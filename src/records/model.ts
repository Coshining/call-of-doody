import type { RunSummary } from '../game/statistics';

export const RECORDS_STORAGE_KEY = 'call-of-doody:records';
export const RECORDS_SCHEMA_VERSION = 1;

export type RecordKey = 'endless' | `level:${string}`;

export interface PersonalBest {
  fastestElapsed?: number;
  fed?: number;
  fedFullness?: number;
  longest: number;
  widest: number;
  bestActiveRelease: number;
}

export interface RecordFlags {
  fastest: boolean;
  fed: boolean;
  longest: boolean;
  widest: boolean;
  activeRelease: boolean;
}

export interface RecordUpdate {
  best: PersonalBest;
  flags: RecordFlags;
  persisted: boolean;
  key: RecordKey | null;
}

export function recordKeyFor(summary: RunSummary): RecordKey | null {
  if (summary.mode === 'endless') return 'endless';
  if (summary.levelId) return `level:${summary.levelId}`;
  return null;
}

export function emptyBest(): PersonalBest {
  return { longest: 0, widest: 0, bestActiveRelease: 0 };
}

export function bestCandidate(summary: RunSummary): PersonalBest {
  const candidate = emptyBest();
  candidate.longest = summary.longest;
  candidate.widest = summary.widest;
  candidate.bestActiveRelease = summary.bestActiveRelease;
  if (summary.mode === 'endless') {
    candidate.fed = summary.fed;
    candidate.fedFullness = summary.fullness;
  } else if (summary.phase === 'won') {
    candidate.fastestElapsed = summary.elapsed;
  }
  return candidate;
}
