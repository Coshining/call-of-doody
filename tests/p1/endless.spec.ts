import { expect, test } from '@playwright/test';
import { act, createGame, handoffDuration, PARAMETERS, step, type Game } from '../../src/game';

const tick = 1 / 120;

function charge(game: Game, taps: number, interval = 0): void {
  act(game, 'hold');
  for (let i = 0; i < taps; i++) {
    act(game, 'push');
    step(game, interval);
  }
}

function lastBite(fullness = 99.9): Game {
  const game = createGame('endless');
  game.distance = PARAMETERS.monsterSpeed * tick / 2;
  game.fullness = fullness;
  act(game, 'push');
  step(game, tick);
  return game;
}

test('同一步碰到出口与喂满只计一次，未喂满则整局结束', () => {
  const game = lastBite();
  expect(game).toMatchObject({ phase: 'playing', distance: 0, fed: 1, fullness: 100 });
  step(game, handoffDuration - tick);
  expect(game).toMatchObject({ fed: 1, fullness: 100, phase: 'playing' });
  step(game, tick);
  expect(game).toMatchObject({ fed: 1, distance: 1, fullness: 0, mouth: 'open', handoffRemaining: 0 });
  expect(game.sounds.filter(s => s === 'swallow')).toHaveLength(1);
  expect(lastBite(98)).toMatchObject({ phase: 'lost', fed: 0, distance: 0 });
});

test('换怪前夹紧的高压持续上升，期间允许用力和松手', () => {
  const game = createGame('endless');
  game.fullness = 99;
  game.distance = 0.1;
  act(game, 'push');
  charge(game, 8);
  step(game, 0.1);
  expect(game.fed).toBe(1);
  const pressure = game.pressure;
  step(game, 0.2);
  expect(game.held).toBe(true);
  expect(game.pressure).toBeGreaterThan(pressure);
  act(game, 'push');
  act(game, 'release');
  step(game, 0.2);
  expect(game).toMatchObject({ held: false, mouth: 'open', fullness: 0, fed: 1 });
  expect(game.emissionPressure).toBeGreaterThan(pressure + 8);
  step(game, 1);
  expect(game.fullness).toBeGreaterThan(0);
});

test('强喷喂满后跨目标仍锁定，尾段继续计尺寸但不喂第二只', () => {
  const game = createGame('endless');
  game.fullness = 99;
  charge(game, 13);
  step(game, 0.9);
  expect(game).toMatchObject({ fed: 1, fullness: 0, forced: true, accidents: 1, peak: 100 });
  const longest = game.longest;
  charge(game, 1);
  expect(game.held).toBe(false);
  step(game, 0.6);
  expect(game.longest).toBeGreaterThan(longest);
  expect(game).toMatchObject({ fed: 1, fullness: 0, forced: false, portions: [], accidents: 1 });
  charge(game, 1);
  expect(game.pressure).toBe(8);
});

test('上一只已接食的正常长条仍可夹断，返还剩余压力但不重复接食', () => {
  const game = createGame('endless');
  game.distance = 0.1;
  game.fullness = 99.9;
  charge(game, 10);
  act(game, 'release');
  step(game, 0.5);
  expect(game).toMatchObject({ fed: 1, fullness: 0, emissionPortion: { contact: 'spent' } });
  act(game, 'hold');
  expect(game.pressure).toBeGreaterThan(0);
  expect(game.pressure).toBeLessThan(80);
  step(game, 1);
  expect(game.fullness).toBe(0);
});

test('未接触的空中小份继续下落，错过和已经掉出场的不能补记', () => {
  const game = createGame('endless');
  game.fullness = 99.9;
  game.distance = 0.9;
  act(game, 'push');
  act(game, 'push');
  step(game, 1);
  act(game, 'push');
  step(game, 0.4);
  expect(game.portions.map(p => p.contact)).toEqual(['miss', 'hit', 'falling']);
  step(game, 0.4);
  expect(game.portions).toHaveLength(1);
  expect(game.fullness).toBe(0);
  step(game, 1);
  expect(game.fullness).toBeCloseTo(1.051648 / 1.05);
  expect(game.fed).toBe(1);
});

test('每只爬得更快，同一份食物的进度更少，首只沿用单关', () => {
  let previousDistance = 1;
  let previousGain = Infinity;
  for (const fed of [0, 1, 2, 7, 15, 30]) {
    const game = createGame('endless');
    game.fed = fed;
    step(game, 1);
    expect(game.distance).toBeLessThan(previousDistance);
    if (!fed) expect(game.distance).toBeCloseTo(1 - PARAMETERS.monsterSpeed, 6);
    previousDistance = game.distance;
    act(game, 'push');
    step(game, 2);
    expect(game.fullness).toBeGreaterThan(0);
    expect(game.fullness).toBeLessThan(previousGain);
    previousGain = game.fullness;
  }
});

test('第八只吃到 80% 被咬，主成绩仍是七只，迟到的落物与操作不翻盘', () => {
  const game = createGame('endless');
  game.fed = 7;
  game.fullness = 80;
  act(game, 'push');
  step(game, 0.2);
  game.distance = 0.0001;
  step(game, tick);
  expect(game.phase).toBe('lost');
  const frozen = structuredClone(game);
  act(game, 'push');
  step(game, 30);
  expect(game).toEqual(frozen);
  expect(game).toMatchObject({ fed: 7, fullness: 80 });
  expect(createGame('endless')).toMatchObject({ fed: 0, fullness: 0, distance: 1, pressure: 0, elapsed: 0 });
});

test('只用正常操作从零连续投喂，比较两种固定节奏的存活成绩', () => {
  function run(taps: number, cycle: number): Game {
    const game = createGame('endless');
    const interval = 0.11;
    while (game.phase === 'playing' && game.elapsed < 900) {
      charge(game, taps, interval);
      act(game, 'release');
      step(game, cycle - taps * interval);
    }
    console.log(`${taps} 下 / ${cycle} 秒：${game.fed} 只，末只 ${game.fullness.toFixed(1)}%，${game.elapsed.toFixed(1)} 秒`);
    expect(game.phase).toBe('lost');
    return game;
  }
  const steady = run(10, 4.2);
  const fast = run(12, 3);
  expect(steady.fed).toBeGreaterThan(0);
  expect(fast.fed).toBeGreaterThan(steady.fed);
  expect(fast.fed).toBeGreaterThanOrEqual(8);
});
