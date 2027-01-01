import type { RunSummary } from '../game/statistics';
import { mergeBest } from './compare';
import {
  bestCandidate, emptyBest, RECORDS_SCHEMA_VERSION, RECORDS_STORAGE_KEY,
  recordKeyFor, type PersonalBest, type RecordUpdate,
} from './model';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface PersistedRecords {
  schemaVersion: number;
  best: Record<string, PersonalBest>;
}

function isBest(value: unknown): value is PersonalBest {
  if (!value || typeof value !== 'object') return false;
  const best = value as Record<string, unknown>;
  const optionalNumbers = ['fastestElapsed', 'fed', 'fedFullness'] as const;
  for (const key of optionalNumbers) {
    if (best[key] !== undefined && typeof best[key] !== 'number') return false;
  }
  return typeof best.longest === 'number'
    && typeof best.widest === 'number'
    && typeof best.bestActiveRelease === 'number';
}

export function loadRecords(storage: StorageLike): Record<string, PersonalBest> {
  const raw = storage.getItem(RECORDS_STORAGE_KEY);
  if (!raw) return {};
  const parsed = JSON.parse(raw) as Partial<PersistedRecords>;
  if (parsed.schemaVersion !== RECORDS_SCHEMA_VERSION || !parsed.best || typeof parsed.best !== 'object') return {};
  const records: Record<string, PersonalBest> = {};
  for (const [key, value] of Object.entries(parsed.best)) {
    if (isBest(value)) records[key] = { ...value };
  }
  return records;
}

export function saveRecords(storage: StorageLike, records: Record<string, PersonalBest>): boolean {
  try {
    const payload: PersistedRecords = {
      schemaVersion: RECORDS_SCHEMA_VERSION,
      best: records,
    };
    storage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function updateRecords(storage: StorageLike, summary: RunSummary): RecordUpdate {
  const key = recordKeyFor(summary);
  const candidate = bestCandidate(summary);
  if (!key) {
    return {
      best: candidate,
      flags: { fastest: false, fed: false, longest: false, widest: false, activeRelease: false },
      persisted: false,
      key: null,
    };
  }

  let records: Record<string, PersonalBest>;
  try {
    records = loadRecords(storage);
  } catch {
    records = {};
  }
  const { best, flags } = mergeBest(records[key] ?? emptyBest(), candidate);
  const persisted = saveRecords(storage, { ...records, [key]: best });
  return { best, flags, persisted, key };
}
