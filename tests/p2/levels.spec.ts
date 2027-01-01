import { expect, test } from '@playwright/test';
import { act, createGame, getLevel, LEVEL_ORDER, nextRoundIsRush, PARAMETERS, step, type Game } from '../../src/game';

const tick = 1 / 120;
const ids = [...LEVEL_ORDER];

function runUntil(game: Game, predicate: () => boolean, limit = 6): void {
  const start = game.elapsed;
  while (game.phase === 'playing' && !predicate() && game.elapsed - start < limit) {
    step(game, tick);
  }
}

/** 直接投入一份已到嘴边附近的产物，隔离关卡变化，不依赖操作节奏。 */
function feedPortion(game: Game, width: number, length: number, distance = 0.6): void {
  game.distance = distance;
  game.mouth = 'open';
  game.portions.push({
    top: 0.2, bottom: 0.2 + length, width, forced: false, travelled: 0.2,
    length, targetLength: length, speed: 1, contact: 'falling', tail: 'pellet',
  });
  step(game, 0.3);
}

function push(game: Game, taps: number): void {
  act(game, 'hold');
  for (let i = 0; i < taps; i += 1) act(game, 'push');
}

function continuationSegments(game: Game): number {
  return game.portions.filter(p => p.width === 18 && p.length === 0.35).length;
}

test('8 个选中关卡可创建，字段完整，喂满获胜、放任被咬', () => {
  expect(ids).toHaveLength(8);
  for (const id of ids) {
    const def = getLevel(id)!;
    expect(def.name.length, `${id} 关卡名`).toBeGreaterThan(0);
    expect(def.description.length, `${id} 变化说明`).toBeGreaterThan(0);
    const game = createGame('single', id);
    expect(game).toMatchObject({ mode: 'single', levelId: id, phase: 'playing', mouth: 'open' });
    expect(game.distance).toBeCloseTo(def.initialDistance, 6);
    expect(game.elapsed).toBe(0);
    expect(game.level).toMatchObject({ stunRemaining: 0, puckerRemaining: 0, rushRemaining: 0, round: 0, continuation: null });

    const win = createGame('single', id);
    win.fullness = 99.9;
    feedPortion(win, 12, 0.2);
    expect(win.phase, `${id} 应能喂满获胜`).toBe('won');
    expect(win.fullness).toBe(100);

    const lose = createGame('single', id);
    runUntil(lose, () => lose.phase === 'lost', 40);
    expect(lose.phase, `${id} 放任应被咬`).toBe('lost');
    expect(lose.distance).toBe(0);
  }
  expect(ids[0]).toBe('01');
  expect(getLevel('01')).toMatchObject({ approachSpeedMultiplier: 1, portionSpeedMultiplier: 1, initialDistance: 1 });
  expect(getLevel('02')!.approachSpeedMultiplier).toBeGreaterThan(1);
  expect(getLevel('02')!.portionSpeedMultiplier).toBeGreaterThan(1);
  expect(getLevel('03')!.initialDistance).toBeLessThan(1);
});

test('重试保持同一关，关卡入口不落入无尽或默认单关', () => {
  for (const id of ids) {
    const first = createGame('single', id);
    const retry = createGame(first.mode, first.levelId ?? undefined);
    expect(retry.levelId).toBe(id);
    expect(retry.mode).toBe('single');
    expect(retry.distance).toBe(first.distance);
    expect(retry.level).toEqual(first.level);
  }
  expect(createGame('endless', '05')).toMatchObject({ mode: 'single', levelId: '05' });
  expect(() => createGame('single', '99')).toThrow(/未知关卡/);
});

test('默认无尽与 ?mode=single 语义不回退', () => {
  const endless = createGame('endless');
  expect(endless).toMatchObject({ mode: 'endless', levelId: null, distance: 1 });
  endless.fullness = 99.9;
  feedPortion(endless, 12, 0.2, 0.5);
  expect(endless.phase).toBe('playing');
  expect(endless.fed).toBe(1);
  expect(endless.handoffRemaining).toBeGreaterThan(0);

  const single = createGame('single');
  expect(single).toMatchObject({ mode: 'single', levelId: null, distance: 1 });
  single.fullness = 99.9;
  feedPortion(single, 12, 0.2, 0.5);
  expect(single.phase).toBe('won');
});

test('02 排出与爬速提高但不改变肠压积累', () => {
  const def = getLevel('02')!;
  const game = createGame('single', '02');
  act(game, 'push');
  expect(game.portions[0].speed).toBeCloseTo(PARAMETERS.portionSpeed * def.portionSpeedMultiplier, 6);
  expect(game.pressure).toBe(0);
  const before = game.distance;
  step(game, 0.5);
  expect(before - game.distance).toBeCloseTo(PARAMETERS.monsterSpeed * def.approachSpeedMultiplier * 0.5, 5);
  const charged = createGame('single', '02');
  act(charged, 'hold');
  act(charged, 'push');
  expect(charged.pressure).toBe(PARAMETERS.pushPressure);
});

test('05 吞后张嘴晕眩期间不逼近，结束后恢复，且不叠加', () => {
  const game = createGame('single', '05');
  const duration = getLevel('05')!.stunDuration!;
  feedPortion(game, 14, 0.4);
  runUntil(game, () => game.mouth === 'open' && game.level.stunRemaining > 0);
  expect(game.mouth).toBe('open');
  expect(game.level.stunRemaining).toBeCloseTo(duration, 2);

  const frozen = game.distance;
  step(game, 0.4);
  expect(game.distance, '晕眩期间不逼近').toBeCloseTo(frozen, 6);

  // 晕眩中再次喂食，新晕眩重置为单次上限，不叠加时长
  feedPortion(game, 14, 0.4, frozen);
  runUntil(game, () => game.mouth === 'open' && game.level.stunRemaining > 0);
  expect(game.level.stunRemaining).toBeLessThanOrEqual(duration + 1e-9);

  runUntil(game, () => game.level.stunRemaining === 0);
  expect(game.level.stunRemaining).toBe(0);
  step(game, 0.5);
  expect(game.distance, '效果结束恢复逼近').toBeLessThan(frozen);
});

test('09 吞后抿嘴停步且不接新份，随后必定重张恢复逼近', () => {
  const game = createGame('single', '09');
  feedPortion(game, 14, 0.4);
  runUntil(game, () => game.mouth === 'pucker');
  expect(game.mouth).toBe('pucker');
  expect(game.level.puckerRemaining).toBeGreaterThan(0);
  const distance = game.distance;
  const fullness = game.fullness;

  game.portions.push({
    top: 0.4, bottom: 0.8, width: 14, forced: false, travelled: 0.4,
    length: 0.4, targetLength: 0.4, speed: 1, contact: 'falling', tail: 'pellet',
  });
  step(game, 0.2);
  expect(game.mouth).toBe('pucker');
  expect(game.fullness, '抿嘴期间不接食').toBe(fullness);
  expect(game.portions.some(p => p.contact === 'miss')).toBe(true);
  expect(game.distance).toBeCloseTo(distance, 6);

  runUntil(game, () => game.mouth === 'open');
  expect(game.mouth).toBe('open');
  expect(game.level.puckerRemaining).toBe(0);
  step(game, 0.5);
  expect(game.distance).toBeLessThan(distance);
});

test('10 正常长条结束或夹断只排一段延迟续段，续段不递归也不受再次夹断影响', () => {
  const natural = createGame('single', '10');
  push(natural, 5);
  act(natural, 'release');
  runUntil(natural, () => natural.emissionPortion === null);
  expect(natural.level.continuation).not.toBeNull();

  runUntil(natural, () => continuationSegments(natural) > 0);
  expect(continuationSegments(natural)).toBe(1);
  runUntil(natural, () => natural.level.continuation === null && continuationSegments(natural) === 0, 6);
  expect(natural.level.continuation).toBeNull();
  step(natural, 4);
  expect(natural.level.continuation, '续段不递归').toBeNull();

  const cut = createGame('single', '10');
  push(cut, 8);
  act(cut, 'release');
  step(cut, 0.1);
  act(cut, 'hold');
  expect(cut.emissionPortion).toBeNull();
  expect(cut.level.continuation).not.toBeNull();

  // 已有一段待落续段时再次释放并夹断，不叠加第二段
  act(cut, 'push');
  act(cut, 'push');
  act(cut, 'release');
  step(cut, 0.05);
  act(cut, 'hold');
  runUntil(cut, () => continuationSegments(cut) > 0);
  expect(continuationSegments(cut)).toBe(1);
  runUntil(cut, () => continuationSegments(cut) === 0, 6);
  step(cut, 4);
  expect(cut.level.continuation).toBeNull();
});

test('10 强喷不生成续段', () => {
  const game = createGame('single', '10');
  push(game, 13);
  expect(game.forced).toBe(true);
  runUntil(game, () => game.emissionPortion === null, 3);
  expect(game.level.continuation).toBeNull();
  step(game, 3);
  expect(game.level.continuation).toBeNull();
  expect(game.portions.some(p => p.width === 18 && p.length === 0.35)).toBe(false);
});

test('06 粗大份获得额外饱腹收益，小份仍有效', () => {
  const thick = createGame('single', '06');
  const thickBase = createGame('single');
  const small = createGame('single', '06');
  const smallBase = createGame('single');
  feedPortion(thick, 30, 0.5);
  feedPortion(thickBase, 30, 0.5);
  feedPortion(small, 12, 0.5);
  feedPortion(smallBase, 12, 0.5);
  expect(thick.fullness).toBeCloseTo(thickBase.fullness * 1.6, 6);
  expect(small.fullness).toBeCloseTo(smallBase.fullness, 6);
  expect(small.fullness).toBeGreaterThan(0);
});

test('15 首轮慢嚼、下一轮先急爬，漏接不换轮且跨轮不清肠压', () => {
  const first = createGame('single', '15');
  const startDistance = first.distance;
  step(first, 0.5);
  expect(startDistance - first.distance).toBeCloseTo(0.0435 * 0.5, 5);
  expect(first.level.round).toBe(0);

  const game = createGame('single', '15');
  push(game, 5);
  expect(game.pressure).toBeGreaterThan(0);
  feedPortion(game, 14, 0.4);
  const slowRemaining = game.mouthRemaining;
  const normal = createGame('single');
  feedPortion(normal, 14, 0.4);
  expect(slowRemaining).toBeGreaterThan(normal.mouthRemaining);
  expect(game.level.round).toBe(0);
  expect(nextRoundIsRush(game), '首轮咀嚼预告下一轮急爬').toBe(true);

  runUntil(game, () => game.mouth === 'open');
  expect(game.level.round).toBe(1);
  expect(game.level.rushRemaining).toBeGreaterThan(0);
  expect(game.pressure).toBeGreaterThan(0);

  const rushStart = game.distance;
  step(game, 0.1);
  const rushDelta = rushStart - game.distance;
  runUntil(game, () => game.level.rushRemaining === 0, 2);
  const normalStart = game.distance;
  step(game, 0.1);
  const normalDelta = normalStart - game.distance;
  expect(rushDelta).toBeGreaterThan(normalDelta * 1.5);

  feedPortion(game, 14, 0.4);
  expect(game.mouth).toBe('chew');
  expect(game.mouthRemaining).toBeCloseTo(normal.mouthRemaining, 6);
  expect(nextRoundIsRush(game), '急爬轮咀嚼预告下一轮慢嚼').toBe(false);
  runUntil(game, () => game.mouth === 'open');
  expect(game.level.round).toBe(2);
  expect(game.level.rushRemaining).toBe(0);
  expect(game.pressure, '跨轮不清肠压').toBeGreaterThan(0);

  const miss = createGame('single', '15');
  miss.mouth = 'chew';
  miss.mouthRemaining = 5;
  miss.distance = 0.6;
  miss.portions.push({
    top: 0.4, bottom: 0.8, width: 14, forced: false, travelled: 0.4,
    length: 0.4, targetLength: 0.4, speed: 1, contact: 'falling', tail: 'pellet',
  });
  step(miss, 0.2);
  expect(miss.level.round, '漏接不换轮').toBe(0);
});
