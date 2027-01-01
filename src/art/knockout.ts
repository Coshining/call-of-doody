import { handoffDuration, type Game } from '../game';
import { reducedMotion } from './impact';
import { both, dots, gold, ink, line, mint, oval, paint, paper, red, type Pen } from './ink';
import { stuffed } from './monster';

const clamp = (x: number) => Math.min(1, Math.max(0, x));

// 本体在换怪窗口内消失，左右两侧的余韵不占用新目标的接食路径。
export function knockoutAge(g: Game, endSeconds: number): number | null {
  if (g.phase === 'won') return endSeconds;
  if (g.phase !== 'playing' || g.lastFedAt === null) return null;
  const age = g.elapsed - g.lastFedAt;
  return age < handoffDuration + 0.35 ? age : null;
}

function puff(c: Pen, progress: number): void {
  const spread = 1 - (1 - progress) ** 3;
  c.globalAlpha *= 1 - progress ** 2;
  both(c, () => {
    c.translate(30 + spread * 74, -10 * spread);
    c.scale(1 - progress * 0.6, 1 - progress * 0.6);
    paint(c, 'M-14-12L-11-55L5-35L48-61L36-17L76-8L33 13L44 45L-18 25Z', gold, 5);
    paint(c, 'M-44 19Q-68 1-44-11C-50-34-18-43-6-27C14-52 40-31 34-13C66-11 56 26 34 23Q16 43-6 29Q-34 46-44 19Z', paper, 4);
    line(c, 'M-10-19Q-22-21-26-12M39 1Q44 8 33 12', 3, '#df9660');
  });
}

export function knockoutBody(c: Pen, mouthY: number, age: number): void {
  const p = reducedMotion() ? 0.22 : clamp(age / handoffDuration);
  const swell = Math.sin(Math.PI * clamp(p / 0.54));
  const collapse = clamp((p - 0.4) / 0.2);
  c.save();
  const drop = reducedMotion() ? 1 : clamp(p / 0.18);
  c.translate(171, mouthY + 45 + Math.max(0, 284 - mouthY) * drop);
  if (p >= 0.44) puff(c, (p - 0.44) / 0.56);
  if (collapse < 1) {
    c.scale(1.1 + 0.14 * swell - collapse, (1 + 0.36 * swell) * (1 - collapse));
    c.translate(0, -45);
    stuffed(c);
  }
  c.restore();
}

function stamp(c: Pen, pop: number): void {
  c.save();
  c.translate(78, 221);
  c.rotate(-0.16);
  c.scale(pop, pop);
  const blast = 'M-60-26L-39-21L-32-37L-14-25L14-42L19-24L58-32L47-13L66-4L49 6L57 29L30 21L20 39L4 25L-29 37L-26 21L-62 26L-48 8L-67-2L-46-10Z';
  paint(c, blast, red, 4);
  dots(c, blast, '#95263e');
  c.transform(1, 0, -0.14, 1, 0, 0);
  c.font = '900 40px Impact, "Arial Black", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineWidth = 7;
  c.strokeStyle = ink;
  c.strokeText('K.O.', 0, 2, 91);
  c.fillStyle = gold;
  c.fillText('K.O.', 0, 2, 91);
  c.restore();
}

function spirit(c: Pen, rise: number): void {
  c.save();
  c.translate(248 + 19 * rise, 288 - 56 * rise);
  c.rotate(0.13);
  both(c, () => {
    paint(c, 'M19 3Q33 2 44-12Q49-4 42 3Q47 11 33 14L21 12Z', paper, 3);
    paint(c, 'M18-9L31-18L27-2Z', gold, 3);
  });
  paint(c, 'M-27 4C-27-25 27-25 27 4Q27 18 8 21Q-5 24 6 36Q-12 33-11 19Q-27 17-27 4Z', mint, 3.5);
  both(c, () => line(c, 'M9-5L17 4M17-5L9 4', 3.5));
  oval(c, 0, 7, 5, 6, ink);
  const halo = 'M-17-26A17 5 0 1 1 17-26A17 5 0 1 1-17-26Z';
  line(c, halo, 7);
  line(c, halo, 3, gold);
  c.restore();
}

export function knockoutMarks(c: Pen, age: number): void {
  const still = reducedMotion();
  c.save();
  if (!still) c.globalAlpha *= 1 - clamp((age - handoffDuration - 0.22) / 0.13);
  stamp(c, still ? 1 : 0.55 + 0.45 * clamp(age / 0.07) + 0.06 * Math.sin(Math.PI * clamp(age / 0.14)));
  if (!still && age >= 0.2) spirit(c, 1 - (1 - clamp((age - 0.2) / 0.5)) ** 2);
  c.restore();
}
