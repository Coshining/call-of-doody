import { expect, test } from '@playwright/test';
import { createGame, type Game } from '../../src/game';
import { performanceState } from '../../src/art/performance/state';

function gameWith(levelId?: string, patch?: Partial<Game>): Game {
  const game = createGame('single', levelId);
  Object.assign(game, patch);
  return game;
}

test('主角表情按压力、夹紧、释放、强喷和终局派生', () => {
  expect(performanceState(gameWith()).player).toBe('ready');
  expect(performanceState(gameWith(undefined, { effort: 0.3 })).player).toBe('straining');
  expect(performanceState(gameWith(undefined, { held: true, pressure: 70 })).player).toBe('critical');
  expect(performanceState(gameWith(undefined, { relief: 0.3 })).player).toBe('releasing');
  expect(performanceState(gameWith(undefined, { forced: true })).player).toBe('panicking');
  expect(performanceState(gameWith(undefined, { phase: 'won' })).player).toBe('won');
  expect(performanceState(gameWith(undefined, { phase: 'lost' })).player).toBe('lost');
});

test('怪物心情识别咀嚼、吞咽、抿嘴、晕眩与急爬', () => {
  expect(performanceState(gameWith()).monster).toBe('open');
  expect(performanceState(gameWith(undefined, { mouth: 'chew' })).monster).toBe('chew');
  expect(performanceState(gameWith(undefined, { mouth: 'swallow' })).monster).toBe('swallow');
  expect(performanceState(gameWith(undefined, { mouth: 'pucker' })).monster).toBe('pucker');

  const stunned = gameWith('05');
  stunned.level.stunRemaining = 1;
  expect(performanceState(stunned).monster).toBe('stunned');

  const rushing = gameWith('15');
  rushing.level.rushRemaining = 1;
  expect(performanceState(rushing).monster).toBe('rushing');
});

test('饱腹度按 25/50/75/95 阈值映射身体阶段', () => {
  const stages = [0, 25, 50, 75, 95].map(fullness => performanceState(gameWith(undefined, { fullness })).bodyStage);
  expect(stages).toEqual([0, 1, 2, 3, 4]);
});

test('01 首次有效接食后出现餐巾，03 首次夹断后铅笔断裂', () => {
  const napkin = gameWith('01', { feedback: 'hit' });
  performanceState(napkin);
  napkin.feedback = null;
  expect(performanceState(napkin).napkin).toBe(true);

  const pencil = gameWith('03', { feedback: 'cut' });
  performanceState(pencil);
  pencil.feedback = null;
  expect(performanceState(pencil).pencilBroken).toBe(true);
});

test('05 胜利时在非减少动态下触发背景旋转', () => {
  expect(performanceState(gameWith('05', { phase: 'won' })).rotateVictory).toBe(true);
  expect(performanceState(gameWith('05', { phase: 'won' }), true).rotateVictory).toBe(false);
});
