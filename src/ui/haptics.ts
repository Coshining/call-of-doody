type Pulse = 'push' | 'hold' | 'release' | 'burst';
const patterns: Record<Pulse, VibratePattern> = {
  push: 12, hold: 20, release: 32, burst: [35, 24, 48],
};
const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
const last = new Map<Pulse, number>();
let active = false;

function vibrate(pattern: VibratePattern): boolean {
  try {
    return navigator.vibrate?.(pattern) ?? false;
  } catch {
    // 嵌入式浏览器可能暴露 API 但禁止调用。
    return false;
  }
}

export function pulse(kind: Pulse): void {
  if (reduced?.matches || document.hidden || !document.hasFocus()) return;
  const now = performance.now();
  // 分开限频，让松手发射和强喷都能接替最后一次用力。
  if (now - (last.get(kind) ?? -Infinity) < (kind === 'push' ? 110 : 180)) return;
  last.set(kind, now);
  active = vibrate(patterns[kind]) || active;
}

export function stopHaptics(): void {
  if (active) vibrate(0);
  active = false;
  last.clear();
}

reduced?.addEventListener?.('change', stopHaptics);
