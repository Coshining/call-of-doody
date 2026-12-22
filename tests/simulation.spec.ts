import { expect, test } from '@playwright/test';
import { act, createGame, PARAMETERS, step, type Game } from '../src/game';

function charge(taps: number): Game {
  const game = createGame();
  act(game, 'hold');
  for (let i = 0; i < taps; i++) act(game, 'push');
  return game;
}

function verifySettlement(game: Game, result: 'won' | 'lost'): void {
  console.log(`结算：${game.phase}，${game.elapsed.toFixed(2)} 秒，饱腹 ${game.fullness.toFixed(2)}%`);
  expect(game.phase).toBe(result);
  const settled = {
    phase: game.phase, elapsed: game.elapsed, distance: game.distance, pressure: game.pressure,
    held: game.held, forced: game.forced, fullness: game.fullness, mouth: game.mouth,
    longest: game.longest, widest: game.widest, peak: game.peak, accidents: game.accidents,
    portions: game.portions.map(portion => ({ ...portion })),
  };
  for (const action of ['hold', 'push', 'release', 'cancel'] as const) act(game, action);
  step(game, 10);
  expect({
    phase: game.phase, elapsed: game.elapsed, distance: game.distance, pressure: game.pressure,
    held: game.held, forced: game.forced, fullness: game.fullness, mouth: game.mouth,
    longest: game.longest, widest: game.widest, peak: game.peak, accidents: game.accidents,
    portions: game.portions,
  }).toEqual(settled);
  const fresh = createGame();
  expect(fresh).toMatchObject({
    phase: 'playing', distance: 1, elapsed: 0, pressure: 0, held: false, forced: false,
    fullness: 0, mouth: 'open', longest: 0, widest: 0, peak: 0, accidents: 0, portions: [], sounds: [],
  });
  act(fresh, 'hold');
  act(fresh, 'push');
  expect(fresh.pressure).toBeGreaterThan(0);
}

test('零压松手、取消夹紧和迟到的抬手都不会凭空投食', () => {
  for (const taps of [0, 9]) {
    const game = charge(taps);
    if (taps > 0) act(game, 'cancel');
    act(game, 'release');
    act(game, 'release');
    step(game, 3);
    expect(game).toMatchObject({
      held: false, forced: false, emissionRemaining: 0, portions: [],
      longest: 0, widest: 0, fullness: 0, mouth: 'open',
    });
    expect(game.sounds).not.toContain('release');
  }
});

test('怪物从远处开始向屁股逼近，约 23 秒无人投喂则失败', () => {
  const game = createGame();
  expect(game.distance).toBe(1);
  step(game, 8);
  expect(game.distance).toBeLessThan(1);
  expect(game.distance).toBeGreaterThan(0);
  step(game, 14);
  expect(game.phase).toBe('playing');
  step(game, 2);
  verifySettlement(game, 'lost');
  expect(game.distance).toBe(0);
  expect(game.elapsed).toBeCloseTo(23, 1);
});

const tick = 1 / 120;

function beforeBite(stepsLeft = 1): Game {
  const game = createGame();
  const biteStep = Math.ceil(1 / (PARAMETERS.monsterSpeed * tick));
  step(game, (biteStep - stepsLeft) * tick);
  expect(game.phase).toBe('playing');
  expect(game.distance).toBeGreaterThan(0);
  game.fullness = 99;
  return game;
}

test('被咬同一步开放点按，最后一口跨过嘴位并喂满，胜局冻结', () => {
  const game = beforeBite();
  act(game, 'push');
  step(game, tick);
  expect(game).toMatchObject({ distance: 0, fullness: 100, portions: [{ contact: 'hit' }], phase: 'won' });
  verifySettlement(game, 'won');
});

test('被咬同一步松手，只计入首步排出量，未满仍判负并冻结', () => {
  const game = beforeBite();
  act(game, 'hold');
  for (let tap = 0; tap < 9; tap++) act(game, 'push');
  act(game, 'release');
  step(game, tick);
  expect(game).toMatchObject({ distance: 0, emissionPortion: { contact: 'hit' }, phase: 'lost' });
  expect(game.fullness).toBeCloseTo(99.158318, 6);
  verifySettlement(game, 'lost');
});

test('晚一步点按无法翻盘或补记饱腹', () => {
  const game = beforeBite();
  step(game, tick);
  expect(game.phase).toBe('lost');
  act(game, 'push');
  step(game, tick);
  expect(game).toMatchObject({ phase: 'lost', fullness: 99, portions: [] });
});

test('提前一步接食仍会停步咀嚼，不提前判负', () => {
  const game = beforeBite(2);
  game.fullness = 98;
  const distance = game.distance;
  act(game, 'push');
  step(game, tick);
  expect(game).toMatchObject({ phase: 'playing', distance, mouth: 'chew' });
  expect(game.fullness).toBeCloseTo(99.051648, 6);
});

test('松手按时间排出；夹断结算已排出部分并返还未排出压力', () => {
  const game = charge(9);
  act(game, 'release');
  expect(game.longest).toBe(0);
  step(game, 0.1);
  const first = game.portions[0].length;
  expect(first).toBeGreaterThan(0);
  step(game, 0.1);
  expect(game.portions[0].length).toBeGreaterThan(first);
  expect(game.fullness).toBe(0);
  const produced = game.portions[0].length;
  expect(game.emissionPressure).toBe(72);
  act(game, 'hold');
  expect(game.feedback).toBe('cut');
  expect(game.pressure).toBeGreaterThan(0);
  expect(game.pressure).toBeLessThan(72);
  step(game, 0.2);
  expect(game.portions[0].length).toBe(produced);
  expect(game.portions[0].travelled).toBeGreaterThan(0);
  expect(game.longest).toBeCloseTo(produced * 100);
  expect(game.widest).toBeCloseTo(game.portions[0].width * 100 / 215);
  step(game, 1);
  expect(game.fullness).toBeGreaterThan(0);
  const whole = charge(9);
  act(whole, 'release');
  step(whole, 1.4);
  expect(whole.pressure).toBe(0);
  expect(whole.longest).toBeCloseTo(57.6);
  expect(whole.widest).toBeCloseTo(game.widest);
  expect(whole.longest).toBeGreaterThan(game.longest);
  expect(whole.fullness).toBeGreaterThan(game.fullness);
  expect(game.pressure / 72 + game.longest / whole.longest).toBeCloseTo(1);
});

test('贴脸先接住前段，后续只按新增长度进食，夹断立即停止收益', () => {
  const near = createGame();
  step(near, 19);
  act(near, 'hold');
  for (let i = 0; i < 9; i++) act(near, 'push');
  act(near, 'release');
  step(near, 0.22);
  expect(near.mouth).toBe('chew');
  expect(near.fullness).toBeGreaterThan(0);
  expect(near.emissionRemaining).toBeGreaterThan(0);
  const partial = near.fullness;
  const active = near.emissionPortion;
  const partialLength = active?.length ?? 0;
  const cutEmission = near.emissionPortion ? { ...near.emissionPortion } : null;
  const cut = {
    ...near,
    portions: near.portions.map(portion => portion === near.emissionPortion ? cutEmission! : { ...portion }),
    emissionPortion: cutEmission,
    sounds: [...near.sounds],
  };
  act(cut, 'hold');
  step(cut, 1);
  expect(cut.fullness).toBe(partial);
  expect(cutEmission?.length).toBe(partialLength);
  step(near, 0.05);
  expect(near.emissionPortion).toBe(active);
  expect(near.emissionPortion?.length).toBeGreaterThan(partialLength);
  expect(near.fullness).toBeGreaterThan(partial);
  expect(near.mouth).toBe('chew');
  expect(near.portions).toHaveLength(1);
  while (near.emissionPortion) step(near, 0.05);
  step(near, near.mouthRemaining + 0.01);
  expect(near.mouth).toBe('swallow');
  expect(near.portions).toHaveLength(1);
  step(near, near.mouthRemaining + 0.01);
  expect(near.mouth).toBe('open');
  expect(near.portions).toHaveLength(0);
  expect(near.sounds.filter(sound => sound === 'swallow')).toHaveLength(1);
});

test('每 3.8 秒夹紧蓄压十次再释放，七轮内获胜', () => {
  const paced = createGame();
  for (let cycle = 0; cycle < 7 && paced.phase === 'playing'; cycle++) {
    act(paced, 'hold');
    for (let tap = 0; tap < 10; tap++) act(paced, 'push');
    act(paced, 'release');
    step(paced, 3.8);
  }
  verifySettlement(paced, 'won');
  expect(paced.elapsed).toBeGreaterThanOrEqual(20);
  expect(paced.elapsed).toBeLessThanOrEqual(40);
});

test('每 4 秒夹紧连点 8、9、10 次，间隔 150 毫秒，均能在 20～40 秒内获胜', () => {
  for (const taps of [8, 9, 10]) {
    const game = createGame();
    for (let cycle = 0; cycle < 10 && game.phase === 'playing'; cycle++) {
      act(game, 'hold');
      for (let tap = 0; tap < taps; tap++) {
        act(game, 'push');
        step(game, 0.15);
      }
      act(game, 'release');
      step(game, 4 - taps * 0.15);
    }
    verifySettlement(game, 'won');
    expect(game.fullness).toBe(100);
    expect(game.accidents).toBe(0);
    expect(game.elapsed).toBeGreaterThanOrEqual(20);
    expect(game.elapsed).toBeLessThanOrEqual(40);
  }
});

test('每 0.4 秒开放单点，偶尔接食仍会被咬', () => {
  const cautious = createGame();
  while (cautious.elapsed < 80 && cautious.phase === 'playing') {
    act(cautious, 'push');
    step(cautious, 0.4);
  }
  verifySettlement(cautious, 'lost');
  expect(cautious.fullness).toBeGreaterThan(0);
  expect(cautious.fullness).toBeLessThan(100);
});

test('闭嘴接触只判一次错过，重新张嘴也不补记收益', () => {
  const game = createGame();
  game.mouth = 'chew';
  game.mouthRemaining = 20;
  act(game, 'hold');
  for (let i = 0; i < 8; i++) act(game, 'push');
  expect(game.pressure).toBe(64);
  step(game, 2);
  expect(game.sounds).toContain('rumble');
  act(game, 'release');
  const missed = game.emissionPortion;
  expect(missed).not.toBeNull();
  step(game, 0.8);
  expect(missed?.contact).toBe('miss');
  const fullness = game.fullness;
  game.mouth = 'open';
  step(game, 2);
  expect(game.fullness).toBe(fullness);

});

test('触顶强喷不可截断，结束后夹紧和释放恢复有效', () => {
  const game = charge(13);
  expect(game).toMatchObject({ forced: true, held: false, pressure: 0, accidents: 1, peak: 100 });
  step(game, 0.2);
  const lockedPressure = game.pressure;
  const lockedLength = game.emissionPortion?.length;
  for (const action of ['hold', 'push', 'release', 'cancel'] as const) act(game, action);
  expect(game).toMatchObject({ forced: true, held: false, pressure: lockedPressure });
  expect(game.emissionPortion?.length).toBe(lockedLength);
  step(game, 1.19);
  expect(game.forced).toBe(true);
  expect(game.emissionPortion?.forced).toBe(true);
  const jetLength = game.emissionPortion?.length;
  act(game, 'hold');
  act(game, 'cancel');
  expect(game.emissionPortion?.length).toBe(jetLength);
  step(game, 0.02);
  expect(game.forced).toBe(false);
  expect(game).toMatchObject({ emissionPressure: 0, emissionPortion: null });
  expect(game.longest).toBeGreaterThan(89.8);
  expect(game.fullness).toBeGreaterThan(0);
  act(game, 'hold');
  expect(game.held).toBe(true);
  act(game, 'push');
  act(game, 'release');
  expect(game.emissionRemaining).toBeGreaterThan(0);
  expect(game.emissionPortion?.forced).toBe(false);
});

test('正常排出中再用力是独立小份，不消耗当前长条', () => {
  const game = charge(9);
  act(game, 'release');
  step(game, 0.2);
  const active = game.emissionPortion;
  act(game, 'push');
  expect(game.emissionPortion).toBe(active);
  expect(game.portions).toHaveLength(2);
  expect(game.portions[1].length).toBeGreaterThan(0);
  step(game, 1);
  expect(game.longest).toBeCloseTo(57.6);
  expect(game.sounds).not.toContain('rumble');
});
