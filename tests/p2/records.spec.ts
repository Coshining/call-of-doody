import { expect, test } from '@playwright/test';
import { act, createGame, type RunSummary } from '../../src/game';
import { reportText } from '../../src/ui/report/card';
import { recordKeyFor } from '../../src/records/model';
import { updateRecords, type StorageLike } from '../../src/records/storage';

function summary(patch: Partial<RunSummary>): RunSummary {
  return {
    mode: 'single',
    levelId: '02',
    phase: 'won',
    fed: 0,
    fullness: 100,
    elapsed: 20,
    longest: 120,
    widest: 10,
    peak: 80,
    bestActiveRelease: 76,
    accidents: 0,
    ...patch,
  };
}

function memoryStorage(initial?: string, failWrite = false): StorageLike {
  let value = initial ?? null;
  return {
    getItem: key => value,
    setItem(_key, next) {
      if (failWrite) throw new Error('quota');
      value = next;
    },
  };
}

test('主动释放纪录只采集非强喷，强喷不会覆盖', () => {
  const released = createGame('single', '02');
  act(released, 'hold');
  for (let i = 0; i < 9; i += 1) act(released, 'push');
  const releasedAt = released.pressure;
  act(released, 'release');
  expect(released.bestActiveRelease).toBe(releasedAt);

  const forced = createGame('single', '02');
  act(forced, 'hold');
  for (let i = 0; i < 13; i += 1) act(forced, 'push');
  expect(forced.forced).toBe(true);
  expect(forced.bestActiveRelease).toBe(0);
});

test('普通关只保存更快成功，较差成绩不覆盖，作品纪录仍按峰值更新', () => {
  const storage = memoryStorage();
  const first = updateRecords(storage, summary({ elapsed: 20, longest: 120, widest: 10, bestActiveRelease: 76 }));
  expect(first.persisted).toBe(true);
  expect(first.flags.fastest).toBe(true);

  const slower = updateRecords(storage, summary({ elapsed: 25, longest: 90, widest: 8, bestActiveRelease: 60 }));
  expect(slower.flags.fastest).toBe(false);
  expect(slower.best.fastestElapsed).toBe(20);
  expect(slower.best.longest).toBe(120);
  expect(slower.best.widest).toBe(10);
  expect(slower.best.bestActiveRelease).toBe(76);

  const wider = updateRecords(storage, summary({ phase: 'lost', elapsed: 30, longest: 80, widest: 15, bestActiveRelease: 60 }));
  expect(wider.best.widest).toBe(15);
  expect(wider.best.fastestElapsed).toBe(20);
});

test('无尽纪录比较最高只数与同分末只饱腹', () => {
  const storage = memoryStorage();
  const seven = updateRecords(storage, summary({ mode: 'endless', levelId: null, fed: 7, fullness: 80, elapsed: 100 }));
  const eight = updateRecords(storage, summary({ mode: 'endless', levelId: null, fed: 8, fullness: 20, elapsed: 120 }));
  const tie = updateRecords(storage, summary({ mode: 'endless', levelId: null, fed: 8, fullness: 30, elapsed: 130 }));

  expect(seven.best.fed).toBe(7);
  expect(eight.best.fed).toBe(8);
  expect(eight.best.fedFullness).toBe(20);
  expect(tie.best.fed).toBe(8);
  expect(tie.best.fedFullness).toBe(30);
});

test('P0 单关不持久化，损坏或不可写存储不抛错', () => {
  expect(recordKeyFor(summary({ mode: 'single', levelId: null }))).toBeNull();

  const corrupt = updateRecords(memoryStorage('{bad json'), summary());
  expect(corrupt.best.longest).toBe(120);
  expect(corrupt.persisted).toBe(true);

  const unwritable = updateRecords(memoryStorage(null, true), summary());
  expect(unwritable.best.longest).toBe(120);
  expect(unwritable.persisted).toBe(false);
});

test('战报文本包含本局与新纪录标记', () => {
  const text = reportText(summary({ elapsed: 20 }), { fastestElapsed: 20, longest: 120, widest: 10, bestActiveRelease: 76 }, {
    fastest: true, fed: false, longest: true, widest: true, activeRelease: true,
  });
  expect(text).toContain('最快成功 20.0 秒 · 新纪录');
  expect(text).toContain('极限主动释放 76% · 新纪录');
});
