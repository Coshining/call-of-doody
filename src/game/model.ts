export type Phase = 'playing' | 'won' | 'lost';
export type Mode = 'single' | 'endless';
export type Mouth = 'open' | 'chew' | 'swallow' | 'pucker';
export type Action = 'push' | 'hold' | 'release' | 'cancel';
export type Sound = 'push' | 'rumble' | 'release' | 'swallow' | 'burst';
export type Feedback = 'hit' | 'miss' | 'cut' | 'burst' | null;

export interface Portion {
  /** 纵坐标向下增大：出口为 0，怪物从 1 向 0 逼近。 */
  top: number;
  bottom: number;
  /** 粗细使用逻辑像素，战报按固定标尺换算。 */
  width: number;
  forced: boolean;
  /** 尾端下落距离、实际排出长度和速度，均以初始口距为单位。 */
  travelled: number;
  length: number;
  targetLength: number;
  speed: number;
  contact: 'falling' | 'hit' | 'miss' | 'spent';
  /** 仅用于绘制。长条脱离时记录模拟秒数，接住后也能继续向嘴里滑落。 */
  tail: 'pellet' | 'attached' | { detachedAt: number };
}

export interface PendingContinuation {
  remaining: number;
  width: number;
  length: number;
}

export interface LevelRuntime {
  /** 05：吞后原地晕眩，张嘴但不逼近。 */
  stunRemaining: number;
  /** 09：吞后抿嘴停步，结束前不接新份。 */
  puckerRemaining: number;
  /** 15：重张后的急爬剩余时间。 */
  rushRemaining: number;
  /** 15：当前轮次，从 0 开始；奇数轮为重张急爬。 */
  round: number;
  /** 10：待落下的延迟续段，只保留一份。 */
  continuation: PendingContinuation | null;
}

export interface Game {
  mode: Mode;
  levelId: string | null;
  level: LevelRuntime;
  fed: number;
  lastFedAt: number | null;
  handoffRemaining: number;
  phase: Phase;
  pressure: number;
  held: boolean;
  forced: boolean;
  mouth: Mouth;
  fullness: number;
  /** 嘴到出口的剩余距离，初始为 1，归零时被咬。 */
  distance: number;
  elapsed: number;
  /** 战报尺寸，单位厘米。 */
  longest: number;
  widest: number;
  peak: number;
  /** 主动释放（非强喷）时达到的最高肠压，用于极限主动释放纪录。 */
  bestActiveRelease: number;
  accidents: number;
  portions: Portion[];
  sounds: Sound[];
  feedback: Feedback;
  effort: number;
  relief: number;
  /** 当前份开始时的压力快照；pressure 只保存尚未消耗的压力。 */
  emissionPressure: number;
  emissionPortion: Portion | null;
  /** 秒；强喷计时包含喷射后的锁定期。 */
  emissionRemaining: number;
  rumbleRemaining: number;
  mouthRemaining: number;
  feedbackRemaining: number;
}

export interface GameParameters {
  maxPressure: number;
  pushPressure: number;
  pressureLeak: number;
  clampThreshold: number;
  autonomousPressure: number;
  maxAutonomousPressure: number;
  autonomousRamp: number;
  forceDuration: number;
  releaseDuration: number;
  portionSpeed: number;
  forceSpeed: number;
  highPressureSpeed: number;
  monsterSpeed: number;
  chewBase: number;
  chewPerLength: number;
  swallowDuration: number;
  fullnessPerWidth: number;
  fullnessPerLength: number;
  minWidth: number;
  maxWidth: number;
  feedbackDuration: number;
  rumbleInterval: number;
  expressionFall: number;
}

export const PARAMETERS: Readonly<GameParameters> = {
  maxPressure: 100,
  pushPressure: 8,
  pressureLeak: 3.5,
  clampThreshold: 60,
  autonomousPressure: 7,
  maxAutonomousPressure: 19,
  autonomousRamp: 1.2,
  forceDuration: 1.4,
  releaseDuration: 0.7,
  portionSpeed: 0.6,
  forceSpeed: 1.65,
  highPressureSpeed: 1.05,
  monsterSpeed: 0.0435,
  chewBase: 0.05,
  chewPerLength: 3,
  swallowDuration: 0.18,
  fullnessPerWidth: 0.4,
  fullnessPerLength: 12,
  minWidth: 9,
  maxWidth: 35,
  feedbackDuration: 0.3,
  rumbleInterval: 0.45,
  expressionFall: 0.75,
};
