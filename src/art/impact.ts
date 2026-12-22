import { PARAMETERS, type Action, type Game } from '../game';
import { both, dots, gold, ink, line, mint, oval, paint, paper, red, type Pen } from './ink';

const motion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const violet = '#7440ee';
const pink = '#ff4986';
const amber = '#ff9a21';
const lime = '#c1ff45';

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

// 两翼的网点与刀锋线都留在角色身后，最深的线尖离弹道仍有 52 像素。
const fringe = `M180 123H93L138 161L112 172L153 201L128 209L163 238L138 259
  L158 263L98 326L145 303L121 359L154 337L115 422H180Z`;

function streaks(c: Pen, color: string, strength: number): void {
  c.save();
  c.globalAlpha *= strength;
  paint(c, `M180 128L82 183L180 153ZM180 166L109 187L180 176ZM180 194L70 202L180 210Z
    M180 232L98 222L180 239ZM180 293L52 235L180 271ZM180 309L112 274L180 329Z
    M180 365L70 268L154 362ZM180 395L135 353L180 405ZM137 420L83 326L153 420Z`, ink);
  paint(c, `M180 153L101 185L180 167ZM180 186L57 198L180 195ZM180 239L62 214L180 258Z
    M180 266L142 249L180 274ZM180 309L77 247L180 295ZM180 397L95 303L180 366Z`, color);
  paint(c, 'M178 177L131 185L178 181ZM180 217L83 208L180 225ZM180 357L92 277L180 339Z', paper);
  c.restore();
}

function chargeColor(g: Game): string {
  if (g.forced || g.pressure >= PARAMETERS.maxPressure * 0.9) return red;
  if (g.pressure >= PARAMETERS.clampThreshold) return amber;
  return violet;
}

/** 右侧半钳，镜像后两枚带齿钳口从屏外方向合拢。 */
function jaw(c: Pen, g: Game, age: number, color: string): void {
  const ratio = g.pressure / PARAMETERS.maxPressure;
  const open = reducedMotion() ? 0 : Math.max(0, 1 - age / 0.105) ** 2;
  const accent = color === violet ? mint : gold;
  c.save();
  c.translate(103 + open * 42, 159);
  paint(c, 'M20-10H75V10H20Z', color, 4);
  for (let i = 0; i < 5; i++) {
    c.save();
    c.translate(34 + i * 7, 0);
    paint(c, 'M0 6L4-6H9L5 6Z', ratio >= (i + 1) * 0.18 ? lime : ink);
    c.restore();
  }
  paint(c, 'M0-21H15L32-10V10L15 21H0V10L9 5V-5L0-10Z', color, 4.5);
  paint(c, 'M0-21H7V-10H0ZM0 10H7V21H0Z', accent, 2.5);
  line(c, 'M12-16L23-10M12 16L23 10', 2.5, accent);
  oval(c, 20, 0, 5, 5, paper, 2.5);
  line(c, 'M18 2L22-2', 2);
  c.restore();
}

const blast = `M-37-22L-18-17L-14-33L-3-22L12-30L14-17L37-21L28-6L43 3
  L27 9L33 25L11 19L6 32L-7 21L-26 30L-24 14L-42 11L-30-2Z`;

function caption(c: Pen, kind: 'hold' | 'push' | 'burst', age: number): void {
  const grip = kind === 'hold';
  const burst = kind === 'burst';
  const text = grip ? '咔!' : burst ? '轰!' : '咚!';
  const life = age / (burst ? 0.48 : 0.31);
  if (life < 0 || life >= 1) return;
  const pop = reducedMotion() ? 0 : Math.max(0, 1 - life * 4);
  const scale = (burst ? 1.17 : 1) - 0.22 * pop ** 2;
  c.save();
  c.globalAlpha *= Math.min(1, (1 - life) * 2.4);
  c.translate(grip ? 292 : burst ? 61 : 50, 223);
  c.rotate(grip ? 0.15 : -0.2);
  c.scale(scale, scale);
  paint(c, blast, grip ? violet : burst ? pink : amber, 4);
  paint(c, 'M-29-15L-13-12L-11-22L-3-16L9-23L10-13L28-14L21-3L32 3L18 6L20 14L-19 14L-17 8L-32 8L-23-1Z', paper);
  c.transform(1, 0, -0.14, 1, 0, 0);
  c.font = '900 30px "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.strokeStyle = ink;
  c.lineWidth = 5;
  c.strokeText(text, 0, 1, 46);
  c.fillStyle = grip ? mint : burst ? paper : gold;
  c.fillText(text, 0, 1, 46);
  c.restore();
}

export function battlefieldInk(c: Pen, g: Game): void {
  if (g.phase !== 'playing') return;
  const age = strike ? g.elapsed - strike.start : Infinity;
  const gripAge = g.elapsed - gripStart;
  const strength = Math.max(0, 1 - age / (g.forced ? 0.52 : 0.31));
  if (!strength && !g.held && !g.forced) return;
  const color = chargeColor(g);
  const hit = strike?.kind === 'hold' ? color : g.forced ? pink : amber;
  c.save();
  c.translate(171, 0);
  both(c, () => {
    c.save();
    c.globalAlpha = g.held || g.forced ? 0.68 : strength * 0.76;
    paint(c, fringe, g.held || g.forced ? color : hit);
    dots(c, fringe, '#201c2b80');
    c.restore();
    if (strength || g.forced) streaks(c, hit, Math.max(strength, g.forced ? 0.4 : 0));
    if (g.held) jaw(c, g, gripAge, color);
  });
  c.restore();
  if (g.held) caption(c, 'hold', gripAge);
  if (strike?.kind === 'push' || strike?.kind === 'burst') caption(c, strike.kind, age);
}
