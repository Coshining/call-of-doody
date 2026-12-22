import { PARAMETERS, type Action, type Game } from '../game';
import type { Pen } from './ink';

const motion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

type Strike = {
  kind: Exclude<Action, 'cancel'> | 'burst';
  start: number;
  power: number;
};

let strike: Strike | undefined;
let gripStart = -Infinity;
let inBurst = false;

export function resetImpact(): void {
  strike = undefined;
  gripStart = -Infinity;
}

export function impact(action: Action, g: Game): void {
  if (action === 'cancel' || g.phase !== 'playing') return resetImpact();
  if (g.forced) return;
  if (action === 'hold') gripStart = g.elapsed;
  if (action === 'release' && !g.emissionRemaining) return resetImpact();
  const power = action === 'push' ? 1 : action === 'hold' ? 0.78 : 0.55 + g.emissionPressure / PARAMETERS.maxPressure;
  strike = { kind: action, start: g.elapsed, power };
}

export function reducedMotion(): boolean {
  return motion?.matches ?? false;
}

/** 只在强喷起点触发一次；失焦清除冲击后，同一次锁定不会再次起震。 */
function trackBurst(g: Game): void {
  if (g.forced && !inBurst && g.emissionRemaining > 0) {
    const age = Math.max(0, PARAMETERS.forceDuration - g.emissionRemaining);
    strike = { kind: 'burst', start: g.elapsed - age, power: 1.95 };
    gripStart = -Infinity;
  }
  inBurst = g.forced;
}

/** 调用方已裁切战场，放大留出的四周余量始终大于偏移。 */
export function recoil(c: Pen, g: Game): void {
  trackBurst(g);
  if (g.phase !== 'playing' || !strike || reducedMotion()) return;
  const age = g.elapsed - strike.start;
  const duration = strike.kind === 'burst' ? 0.33 : 0.19;
  if (age < 0 || age >= duration) return;
  const kick = strike.power * (1 - age / duration) ** 2;
  const zoom = 1 + 0.039 * kick;
  const dx = 4 * kick * Math.cos(age * 63);
  const dy = 3.5 * kick * Math.sin(age * 52 + 0.8);
  c.translate(171 + dx, 270 + dy);
  c.scale(zoom, zoom);
  c.translate(-171, -270);
}
