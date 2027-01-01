import { expect, test } from '@playwright/test';
import { act, createGame, PARAMETERS } from '../../src/game';
import {
  BEAT_INTERVAL_MS, COMBO_THRESHOLD, RESUME_PROTECTION_MS, beginRhythmSession, createRhythmState,
  comboFlashActive, judgePush, resetRhythmOnResume, type RhythmState,
} from '../../src/game/rhythm';

function session(enabled = true, startedAtMs = 10_000): RhythmState {
  return createRhythmState(enabled, startedAtMs);
}

test('强拍、普通拍与错拍按窗口给基础倍率', () => {
  const state = session();
  expect(judgePush(state, 10_000)).toMatchObject({ verdict: 'strong', multiplier: 1.5 });
  expect(judgePush(state, 10_000 + 600 + 40)).toMatchObject({ verdict: 'strong', multiplier: 1.5 });
  expect(judgePush(state, 10_000 + 1200 + 75)).toMatchObject({ verdict: 'normal', multiplier: 1.2 });
  expect(judgePush(state, 10_000 + 1800 + 150)).toMatchObject({ verdict: 'miss', multiplier: 1 });
});

test('同一拍点最多奖励一次，重复点按不重复累计连击', () => {
  const state = session();
  expect(judgePush(state, 10_000)).toMatchObject({ multiplier: 1.5, combo: 1 });
  expect(judgePush(state, 10_000 + 20)).toMatchObject({ multiplier: 1, combo: 1 });
  expect(state.lastRewardedBeat).toBe(0);
  expect(judgePush(state, 10_000 + BEAT_INTERVAL_MS)).toMatchObject({ multiplier: 1.5, combo: 2 });
});

test('连续踩准满 4 次后强拍与普通拍收益提升，错过清零', () => {
  const state = session();
  const taps = [0, 1, 2, 3].map(index => 10_000 + index * BEAT_INTERVAL_MS);
  expect(judgePush(state, taps[0])).toMatchObject({ multiplier: 1.5, combo: 1 });
  expect(judgePush(state, taps[1])).toMatchObject({ multiplier: 1.5, combo: 2 });
  expect(judgePush(state, taps[2])).toMatchObject({ multiplier: 1.5, combo: 3 });
  // 第 4 次踩准达到阈值，立即享受连击收益。
  expect(judgePush(state, taps[3])).toMatchObject({ multiplier: 1.75, combo: COMBO_THRESHOLD });

  // 下一拍是普通拍，连击加成应为 1.35。
  expect(judgePush(state, 10_000 + 4 * BEAT_INTERVAL_MS + 80)).toMatchObject({ verdict: 'normal', multiplier: 1.35, combo: 5 });

  // 错过窗口连击清零。
  expect(judgePush(state, 10_000 + 5 * BEAT_INTERVAL_MS + 400)).toMatchObject({ verdict: 'miss', multiplier: 1, combo: 0 });
});

test('恢复后进入保护期，期间输入无加成、随后重新判定', () => {
  const state = session();
  resetRhythmOnResume(state, 20_000);
  expect(state.protectedUntilMs).toBe(20_000 + RESUME_PROTECTION_MS);
  expect(judgePush(state, 20_000 + 10)).toMatchObject({ multiplier: 1, combo: 0 });
  expect(judgePush(state, 20_000 + 2 * BEAT_INTERVAL_MS)).toMatchObject({ multiplier: 1.5, combo: 1 });
});

test('关闭节奏不累计连击、始终不改变基础输入', () => {
  const state = session(false);
  for (let index = 0; index < 4; index += 1) {
    expect(judgePush(state, 10_000 + index * BEAT_INTERVAL_MS)).toMatchObject({ multiplier: 1, combo: 0 });
  }
});

test('act 的倍率只作用于夹紧态，开放点按不加成', () => {
  const clamped = createGame('single', '02');
  act(clamped, 'hold');
  act(clamped, 'push', 1.5);
  expect(clamped.pressure).toBeCloseTo(PARAMETERS.pushPressure * 1.5, 6);

  const clampedBase = createGame('single', '02');
  act(clampedBase, 'hold');
  act(clampedBase, 'push');
  expect(clampedBase.pressure).toBe(PARAMETERS.pushPressure);

  const openBase = createGame('single', '02');
  act(openBase, 'push');
  const open = createGame('single', '02');
  act(open, 'push', 1.5);
  expect(open.pressure).toBe(0);
  expect(open.portions).toHaveLength(1);
  expect(open.portions[0].width).toBe(openBase.portions[0].width);
});

test('开始会话与重开只重定锚点，保留开关偏好', () => {
  const state = session(true, 10_000);
  expect(state.startedAtMs).toBe(10_000);
  beginRhythmSession(state, 30_000);
  expect(state).toMatchObject({ enabled: true, startedAtMs: 30_000, combo: 0, lastRewardedBeat: -1 });
});

test('comboFlashActive 只在获得奖励且连击达标时成立', () => {
  const state = session();
  // 前三拍只累计连击，不触发强化。
  expect(comboFlashActive(judgePush(state, 10_000))).toBe(false);
  expect(comboFlashActive(judgePush(state, 10_000 + 1 * BEAT_INTERVAL_MS))).toBe(false);
  expect(comboFlashActive(judgePush(state, 10_000 + 2 * BEAT_INTERVAL_MS))).toBe(false);

  // 第四拍强拍触发强化。
  const fourth = judgePush(state, 10_000 + 3 * BEAT_INTERVAL_MS);
  expect(fourth).toMatchObject({ verdict: 'strong', multiplier: 1.75, combo: COMBO_THRESHOLD });
  expect(comboFlashActive(fourth)).toBe(true);

  // 达标后的普通拍同样触发。
  const normal = judgePush(state, 10_000 + 4 * BEAT_INTERVAL_MS + 80);
  expect(normal).toMatchObject({ verdict: 'normal', multiplier: 1.35, combo: COMBO_THRESHOLD + 1 });
  expect(comboFlashActive(normal)).toBe(true);

  // 同一拍点重复点按没有奖励，不触发。
  const repeated = judgePush(state, 10_000 + 4 * BEAT_INTERVAL_MS + 80);
  expect(repeated).toMatchObject({ verdict: 'normal', multiplier: 1, combo: COMBO_THRESHOLD + 1 });
  expect(comboFlashActive(repeated)).toBe(false);

  // 错拍清零，不触发。
  const miss = judgePush(state, 10_000 + 5 * BEAT_INTERVAL_MS + 400);
  expect(miss).toMatchObject({ verdict: 'miss', multiplier: 1, combo: 0 });
  expect(comboFlashActive(miss)).toBe(false);
});
