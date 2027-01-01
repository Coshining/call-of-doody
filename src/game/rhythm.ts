// 呼吸拍使用文档单调时间线：输入时间戳与 performance.now() 共享同一时间原点，
// 不依赖 game.elapsed、rAF 时间戳或 AudioContext.currentTime。
export const BREATHING_BPM = 100;
export const BEAT_INTERVAL_MS = 60000 / BREATHING_BPM;
export const STRONG_WINDOW_MS = 50;
export const NORMAL_WINDOW_MS = 100;
export const COMBO_THRESHOLD = 4;
export const RESUME_PROTECTION_MS = 1000;

export type BeatVerdict = 'strong' | 'normal' | 'miss';

export interface RhythmState {
  enabled: boolean;
  /** 节拍网格锚点，单位毫秒，与 performance.now() 同一时间原点。 */
  startedAtMs: number;
  combo: number;
  /** 恢复后的保护期结束时刻；此前输入照常生效但不奖励。 */
  protectedUntilMs: number;
  /** 已奖励过的拍点序号，用于保证同一拍点最多奖励一次。 */
  lastRewardedBeat: number;
}

export interface PushJudgement {
  verdict: BeatVerdict;
  multiplier: number;
  combo: number;
}

export function createRhythmState(enabled: boolean, nowMs = 0): RhythmState {
  return {
    enabled,
    startedAtMs: nowMs,
    combo: 0,
    protectedUntilMs: 0,
    lastRewardedBeat: -1,
  };
}

/** 开始或重开一局：从当前时刻重定锚点并清空连击，保留 enabled 偏好。 */
export function beginRhythmSession(state: RhythmState, nowMs: number): void {
  state.startedAtMs = nowMs;
  state.combo = 0;
  state.lastRewardedBeat = -1;
  state.protectedUntilMs = 0;
}

/** 页面隐藏、冻结或从 bfcache 恢复后调用：重定锚点、清空连击并进入保护期。 */
export function resetRhythmOnResume(state: RhythmState, nowMs: number): void {
  state.startedAtMs = nowMs;
  state.combo = 0;
  state.lastRewardedBeat = -1;
  state.protectedUntilMs = nowMs + RESUME_PROTECTION_MS;
}

export function beatIndexAt(state: RhythmState, nowMs: number): number {
  return Math.round((nowMs - state.startedAtMs) / BEAT_INTERVAL_MS);
}

/** 归一化相位，范围 [0, 1)；0 表示正好落在拍点上。 */
export function phaseAt(state: RhythmState, nowMs: number): number {
  const offset = nowMs - state.startedAtMs;
  const normalized = ((offset % BEAT_INTERVAL_MS) + BEAT_INTERVAL_MS) % BEAT_INTERVAL_MS;
  return normalized / BEAT_INTERVAL_MS;
}

function beatDeltaMs(state: RhythmState, nowMs: number): number {
  const offset = nowMs - state.startedAtMs;
  return offset - beatIndexAt(state, nowMs) * BEAT_INTERVAL_MS;
}

export function judgePush(state: RhythmState, nowMs: number): PushJudgement {
  if (!state.enabled || nowMs < state.protectedUntilMs) {
    return { verdict: 'miss', multiplier: 1, combo: state.combo };
  }
  if (nowMs < state.startedAtMs) {
    return { verdict: 'miss', multiplier: 1, combo: state.combo };
  }

  const beatIndex = beatIndexAt(state, nowMs);
  const absDelta = Math.abs(beatDeltaMs(state, nowMs));
  const verdict: BeatVerdict = absDelta <= STRONG_WINDOW_MS ? 'strong'
    : absDelta <= NORMAL_WINDOW_MS ? 'normal' : 'miss';

  if (verdict === 'miss') {
    state.combo = 0;
    return { verdict, multiplier: 1, combo: 0 };
  }
  // 同一拍点只奖励一次；重复点按不重复奖励，也不重复累计连击。
  if (state.lastRewardedBeat === beatIndex) {
    return { verdict, multiplier: 1, combo: state.combo };
  }

  state.lastRewardedBeat = beatIndex;
  state.combo += 1;
  const boosted = state.combo >= COMBO_THRESHOLD;
  const multiplier = verdict === 'strong' ? (boosted ? 1.75 : 1.5) : (boosted ? 1.35 : 1.2);
  return { verdict, multiplier, combo: state.combo };
}

/** 连击强化反馈的触发条件：确实获得奖励且连击达到阈值。 */
export function comboFlashActive(judgement: PushJudgement): boolean {
  return judgement.multiplier > 1 && judgement.combo >= COMBO_THRESHOLD;
}
