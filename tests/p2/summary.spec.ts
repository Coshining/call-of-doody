import { expect, test } from '@playwright/test';
import { createGame, summarize } from '../../src/game';

test('结算快照冻结当前字段且不随后续状态变化', () => {
  const game = createGame('single');
  game.phase = 'won';
  game.elapsed = 12.3;
  game.longest = 123.4;
  game.widest = 9.8;
  game.peak = 87.6;
  game.accidents = 2;
  game.fullness = 66.7;

  const summary = summarize(game);

  expect(summary).toEqual({
    mode: 'single',
    levelId: null,
    phase: 'won',
    fed: 0,
    fullness: 66,
    elapsed: 12.3,
    longest: 123.4,
    widest: 9.8,
    peak: 87,
    bestActiveRelease: 0,
    accidents: 2,
  });

  game.longest = 999;
  game.fullness = 100;
  expect(summary.longest).toBe(123.4);
  expect(summary.fullness).toBe(66);
});

test('战报数值保留现有 P0 取整与单位口径', () => {
  const game = createGame('endless');
  game.fed = 7;
  game.fullness = 80.9;
  game.peak = 100;

  const summary = summarize(game);

  expect(summary.fed).toBe(7);
  expect(summary.fullness).toBe(80);
  expect(summary.peak).toBe(100);
});
