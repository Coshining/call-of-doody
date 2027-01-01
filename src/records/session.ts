import type { RunSummary } from '../game/statistics';
import { renderPersonalBest, reportText, shareReport } from '../ui/report/card';
import type { PersonalBest, RecordFlags } from './model';
import { updateRecords, type StorageLike } from './storage';

export interface RecordSession {
  render(summary: RunSummary, personalBest: HTMLElement, share: HTMLButtonElement): void;
  share(): void;
  reset(): void;
}

export function createRecordSession(): RecordSession {
  const memory = new Map<string, string>();
  const storage: StorageLike = {
    getItem(key) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return memory.get(key) ?? null;
      }
    },
    setItem(key, value) {
      memory.set(key, value);
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // 持久化不可用时仅保留内存快照，不阻断结算与重试。
      }
    },
  };

  let summary: RunSummary | null = null;
  let best: PersonalBest | null = null;
  let flags: RecordFlags | null = null;
  let eligible = false;

  return {
    render(current, personalBestElement, shareElement) {
      const update = updateRecords(storage, current);
      summary = current;
      best = update.best;
      flags = update.flags;
      eligible = update.key !== null;
      renderPersonalBest(personalBestElement, current, update.best, update.flags, update.persisted, eligible);
      shareElement.hidden = false;
    },
    share() {
      if (!summary || !best || !flags) return;
      void shareReport(reportText(summary, best, flags, eligible));
    },
    reset() {
      summary = null;
      best = null;
      flags = null;
      eligible = false;
    },
  };
}
