export type Phase = 'playing' | 'won' | 'lost';
export type Mouth = 'open' | 'chew' | 'swallow';
export type Action = 'push' | 'hold' | 'release' | 'cancel';
export type Sound = 'push' | 'rumble' | 'release' | 'swallow' | 'burst';
export type Feedback = 'hit' | 'miss' | 'cut' | 'burst' | null;

export interface Portion {
  /** Absolute vertical coordinates: outlet is 1; the monster approaches 0. */
  top: number;
  bottom: number;
  /** Width in logical pixels on a 342px-wide canvas. */
  width: number;
  forced: boolean;
  /** Distance travelled from the outlet and total produced length. */
  travelled: number;
  length: number;
}

export interface Game {
  phase: Phase;
  pressure: number;
  held: boolean;
  forced: boolean;
  mouth: Mouth;
  fullness: number;
  distance: number;
  elapsed: number;
  longest: number;
  widest: number;
  peak: number;
  accidents: number;
  portions: Portion[];
  sounds: Sound[];
  feedback: Feedback;
  effort: number;
  relief: number;
  /** Internal simulation clocks, in seconds. */
  emissionRemaining: number;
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
  releaseDuration: number;
  forceDuration: number;
  portionSpeed: number;
  monsterSpeed: number;
  chewBase: number;
  chewPerLength: number;
  swallowDuration: number;
  fullnessPerPressure: number;
  fullnessPerLength: number;
  minWidth: number;
  maxWidth: number;
  feedbackDuration: number;
  expressionRise: number;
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
  releaseDuration: 0.55,
  forceDuration: 1.4,
  portionSpeed: 0.72,
  monsterSpeed: 0.0435,
  chewBase: 1.15,
  chewPerLength: 3.1,
  swallowDuration: 0.38,
  fullnessPerPressure: 0.52,
  fullnessPerLength: 25,
  minWidth: 9,
  maxWidth: 35,
  feedbackDuration: 0.3,
  expressionRise: 0.09,
  expressionFall: 0.75,
};
