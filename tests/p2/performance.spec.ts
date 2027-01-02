import { expect, test } from '@playwright/test';
import { createGame, type Game } from '../../src/game';
import { isThickPortion, levelLook, performanceState, type LevelLook } from '../../src/art/performance/state';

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

test('P2 关卡映射到专属物件与造型，P0/P1 保持普通怪', () => {
  const mappings: Array<[string, LevelLook]> = [
    ['02', 'bench'],
    ['03', 'trench'],
    ['05', 'rainbow'],
    ['06', 'glutton'],
    ['09', 'clean-freak'],
    ['10', 'mushroom'],
    ['15', 'abyss'],
  ];
  for (const [levelId, look] of mappings) {
    expect(levelLook(gameWith(levelId))).toBe(look);
    expect(performanceState(gameWith(levelId)).levelLook).toBe(look);
  }
  expect(levelLook(gameWith())).toBe('plain');
  expect(performanceState(gameWith()).levelLook).toBe('plain');
  expect(levelLook(gameWith('01'))).toBe('plain');
});

test('02 高速提示与 06 粗大收益标记按关卡和产物阈值派生', () => {
  expect(performanceState(gameWith('02')).speedBoost).toBe(true);
  expect(performanceState(gameWith()).speedBoost).toBe(false);

  const thick = gameWith('06');
  thick.portions.push({
    top: 0, bottom: 0, width: 28, forced: false, travelled: 0, length: 1, targetLength: 1,
    speed: 0.6, contact: 'falling', tail: 'pellet',
  });
  expect(performanceState(thick).thickReward).toBe(true);
  expect(isThickPortion(thick, 28)).toBe(true);
  expect(isThickPortion(thick, 27.9)).toBe(false);
});

test('05 晕眩、09 泪痕、10 续段与 15 腹部轮纹由关卡状态派生', () => {
  const stunned = gameWith('05');
  stunned.level.stunRemaining = 1;
  expect(performanceState(stunned).stunMarkers).toBe(true);
  expect(performanceState(gameWith('05')).stunMarkers).toBe(false);

  const pucker = gameWith('09', { mouth: 'pucker' });
  pucker.level.puckerRemaining = 0.8;
  expect(performanceState(pucker).tears).toBe(true);
  expect(performanceState(gameWith('09')).tears).toBe(false);

  const continuation = gameWith('10');
  continuation.level.continuation = { remaining: 0.3, width: 18, length: 0.35 };
  expect(performanceState(continuation).continuationPending).toBe(true);
  expect(performanceState(gameWith('10')).continuationPending).toBe(false);

  const rushPreview = gameWith('15', { mouth: 'chew' });
  rushPreview.level.round = 0;
  expect(performanceState(rushPreview).bossPattern).toBe('rush');

  const calmPreview = gameWith('15', { mouth: 'chew' });
  calmPreview.level.round = 1;
  expect(performanceState(calmPreview).bossPattern).toBe('calm');

  const rushing = gameWith('15');
  rushing.level.round = 1;
  rushing.level.rushRemaining = 0.5;
  expect(performanceState(rushing).bossPattern).toBe('rush');
});
