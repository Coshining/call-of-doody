import { emptyBest, type PersonalBest, type RecordFlags } from './model';

export function mergeBest(current: PersonalBest, candidate: PersonalBest): { best: PersonalBest; flags: RecordFlags } {
  const best = { ...current };
  const flags: RecordFlags = {
    fastest: false,
    fed: false,
    longest: candidate.longest > best.longest,
    widest: candidate.widest > best.widest,
    activeRelease: candidate.bestActiveRelease > best.bestActiveRelease,
  };

  if (flags.longest) best.longest = candidate.longest;
  if (flags.widest) best.widest = candidate.widest;
  if (flags.activeRelease) best.bestActiveRelease = candidate.bestActiveRelease;

  if (candidate.fastestElapsed !== undefined) {
    flags.fastest = best.fastestElapsed === undefined || candidate.fastestElapsed < best.fastestElapsed;
    if (flags.fastest) best.fastestElapsed = candidate.fastestElapsed;
  }

  if (candidate.fed !== undefined && candidate.fedFullness !== undefined) {
    flags.fed = best.fed === undefined
      || candidate.fed > best.fed
      || (candidate.fed === best.fed && candidate.fedFullness > (best.fedFullness ?? 0));
    if (flags.fed) {
      best.fed = candidate.fed;
      best.fedFullness = candidate.fedFullness;
    }
  }

  return { best, flags };
}

export function cloneBest(best: PersonalBest): PersonalBest {
  return { ...best };
}

export function hasAnyRecord(best: PersonalBest): boolean {
  return best.fastestElapsed !== undefined
    || best.fed !== undefined
    || best.longest > 0
    || best.widest > 0
    || best.bestActiveRelease > 0;
}

export const emptyBestRecord = emptyBest;
