import type { Game, Mode, Phase, Portion } from './model';

// P0 单局战报沿用固定标尺：初始口距 100 厘米，粗细按 215 逻辑像素换算。
const mouthDistanceCentimeters = 100;
const widthScale = 215;

export interface RunSummary {
  mode: Mode;
  levelId: string | null;
  phase: Phase;
  fed: number;
  fullness: number;
  elapsed: number;
  longest: number;
  widest: number;
  peak: number;
  bestActiveRelease: number;
  accidents: number;
}

export function recordSize(game: Game, portion: Portion): void {
  game.longest = Math.max(game.longest, portion.length * mouthDistanceCentimeters);
  game.widest = Math.max(game.widest, portion.width * mouthDistanceCentimeters / widthScale);
}

export function summarize(game: Game): RunSummary {
  return {
    mode: game.mode,
    levelId: game.levelId,
    phase: game.phase,
    fed: game.fed,
    fullness: Math.floor(game.fullness),
    elapsed: game.elapsed,
    longest: game.longest,
    widest: game.widest,
    peak: Math.floor(game.peak),
    bestActiveRelease: Math.floor(game.bestActiveRelease),
    accidents: game.accidents,
  };
}
