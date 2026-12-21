import { expect, test } from '@playwright/test';
import { act, createGame, step, type Game } from '../src/game';

function charge(taps: number): Game {
  const game = createGame();
  act(game, 'hold');
  for (let i = 0; i < taps; i++) act(game, 'push');
  return game;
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
  expect(game.phase).toBe('lost');
  expect(game.distance).toBe(0);
  expect(game.elapsed).toBeCloseTo(23, 1);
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
  const cut = structuredClone(near);
  act(cut, 'hold');
  step(cut, 1);
  expect(cut.fullness).toBe(partial);
  step(near, 1);
  expect(near.fullness).toBeGreaterThan(partial);
  const far = charge(9);
  act(far, 'release');
  step(far, 1.5);
  expect(near.fullness).toBeCloseTo(far.fullness);
  expect(near.mouth).toBe('chew');
  expect(near.portions).toHaveLength(1);
  step(near, near.mouthRemaining + 0.01);
  expect(near.mouth).toBe('swallow');
  expect(near.portions).toHaveLength(1);
  step(near, near.mouthRemaining + 0.01);
  expect(near.mouth).toBe('open');
  expect(near.portions).toHaveLength(0);
  expect(near.fullness).toBeCloseTo(far.fullness);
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
  expect(paced.phase).toBe('won');
  expect(paced.elapsed).toBeGreaterThanOrEqual(20);
  expect(paced.elapsed).toBeLessThanOrEqual(40);
});

test('每 0.4 秒开放单点，偶尔接食仍会被咬', () => {
  const cautious = createGame();
  while (cautious.elapsed < 80 && cautious.phase === 'playing') {
    act(cautious, 'push');
    step(cautious, 0.4);
  }
  expect(cautious.phase).toBe('lost');
  expect(cautious.fullness).toBeGreaterThan(0);
  expect(cautious.fullness).toBeLessThan(100);
});

test('闭嘴接触只判一次错过，夹紧蓄压肠鸣，强喷清除夹紧', () => {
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

  const forced = createGame();
  act(forced, 'hold');
  for (let i = 0; i < 13; i++) act(forced, 'push');
  expect(forced.forced).toBe(true);
  expect(forced.held).toBe(false);
  step(forced, 1.5);
  expect(forced.forced).toBe(false);
  act(forced, 'hold');
  expect(forced.held).toBe(true);
});

test('触顶强喷不可截断，结束后夹紧和释放恢复有效', () => {
  const game = createGame();
  act(game, 'hold');
  for (let i = 0; i < 13; i++) act(game, 'push');
  expect(game.forced).toBe(true);
  const length = game.portions[0].length;
  act(game, 'hold');
  act(game, 'cancel');
  expect(game.forced).toBe(true);
  step(game, 1.5);
  expect(game.forced).toBe(false);
  act(game, 'hold');
  act(game, 'push');
  act(game, 'release');
  expect(game.emissionRemaining).toBeGreaterThan(0);
  expect(game.portions.some(portion => portion.length >= length)).toBe(true);
});

test('终局冻结时间和进度，非终局后续操作不改变结算状态', () => {
  const game = createGame();
  step(game, 30);
  expect(game.phase).toBe('lost');
  const elapsed = game.elapsed;
  const distance = game.distance;
  act(game, 'hold');
  act(game, 'push');
  act(game, 'release');
  step(game, 10);
  expect(game).toMatchObject({ phase: 'lost', elapsed, distance, pressure: 0 });
});
