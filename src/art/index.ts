import type { Game } from '../game';
import { city } from './city';
import { gold, ink, label, line, oval, paint, paper, red, type Pen } from './ink';
import { monster, bubble } from './monster';
import { portions } from './portions';
import { radio } from './radio';

function outlet(c: Pen, g: Game, time: number): void {
  const strain = g.pressure / 100;
  const shake = g.forced ? Math.sin(time * 60) * 4 : g.held && strain > 0.65 ? Math.sin(time * 24) * strain * 2 : 0;
  c.save();
  c.translate(171 + shake, 137 + g.effort * 4);
  c.rotate(g.forced ? Math.sin(time * 47) * 0.035 : 0);
  // A broad uniform belt and simple padded seat suggest the outlet without anatomy.
  paint(c, 'M-87-12L-69 2L-60 40L-78 49L-94 28ZM87-12L69 2L60 40L78 49L94 28Z', '#486554', 4);
  paint(c, 'M-71-9Q-63 5-44 0L-23-5L0 1L23-5L44 0Q64 4 71-9L78 12Q57 23 36 18L0 13L-36 18Q-59 23-78 12Z', '#566f54', 4);
  line(c, 'M-63 4Q-48 12-34 8M63 4Q48 12 34 8', 3, '#a4ae70');
  paint(c, 'M-82 27Q-86 6-58 1Q-26-4 0 7Q27-4 58 1Q85 6 82 27L68 47Q39 56 0 51Q-40 56-68 47Z', '#de795b', 5);
  paint(c, 'M-60 15Q-38 3-16 18L0 20L16 18Q40 3 60 15L56 38Q31 48 0 41Q-33 48-56 38Z', '#f4966d');
  paint(c, 'M-57 23Q-34 9-13 24M57 23Q34 9 13 24', '#bd5550');
  line(c, 'M-5 24L0 29L5 24', 2.6, '#a94649');
  oval(c, -45, 29, 2, 1.5, '#ffd093');
  oval(c, 45, 29, 2, 1.5, '#ffd093');
  c.restore();
  if (g.pressure >= 60 || g.forced) {
    const n = Math.sin(time * 19) * 2;
    line(c, `M65 151L56 158L65 165M277 151L286 158L277 165`, g.forced ? 3 : 1.8, g.forced ? red : '#bd6750');
    if (g.pressure >= 90) {
      line(c, `M85 179L80 ${174 + n}M257 179L262 ${174 - n}`, 2, red);
    }
  }
}

function lane(c: Pen, time: number, near: number): void {
  c.save();
  c.globalAlpha = 0.48;
  line(c, 'M112 177L138 195M230 177L204 195', 2, '#a45e4b');
  c.setLineDash([5, 7]);
  c.lineDashOffset = -time * 15;
  line(c, `M${171 - near * 13} 183L171 354M${171 + near * 13} 183L171 354`, 1.3, '#b96b4e');
  c.setLineDash([]);
  c.restore();
  oval(c, 171, 193, 37, 7, '#fff0b6');
  oval(c, 171, 193, 24, 3, '#e8a153');
}

function marks(c: Pen, g: Game, t: number): void {
  if (g.feedback === 'hit') {
    oval(c, 171, 282, 44 + Math.sin(t * 18) * 7, 24 + Math.cos(t * 18) * 4, '#ffdf51');
    for (let index = 0; index < 6; index += 1) {
      const angle = index * Math.PI / 3 + t * 0.5;
      const x = 171 + Math.cos(angle) * 62;
      const y = 282 + Math.sin(angle) * 42;
      line(c, `M${x} ${y}L${x + Math.cos(angle) * 11} ${y + Math.sin(angle) * 11}`, 3, gold);
    }
  }
  if (g.feedback === 'miss') {
    label(c, '×', 171, 279, 40, red);
    line(c, 'M126 263L117 254M216 263L225 254', 3, red);
  }
  if (g.feedback === 'cut') {
    line(c, 'M139 248L153 258M204 244L191 256', 3.5, gold);
    oval(c, 171, 260, 7, 4, '#ffd096');
  }
  if (g.feedback === 'burst' || g.forced) {
    c.save();
    c.globalAlpha = 0.12 + 0.08 * (1 + Math.sin(t * 22));
    c.fillStyle = red;
    c.fillRect(0, 130, 342, 290);
    c.restore();
    for (let index = 0; index < 5; index += 1) {
      const x = (index * 79 + t * 83) % 342;
      line(c, `M${x} ${192 + index * 23}L${x + 15} ${189 + index * 23}`, 2, '#fff4cd');
    }
  }
}

function captions(c: Pen, g: Game): void {
  if (g.phase !== 'playing') {
    const win = g.phase === 'won';
    paint(c, 'M97 224L245 224L235 268L107 268Z', ink, 2.5);
    label(c, win ? '目标已解除威胁' : '核心设施遇袭', 171, 246, 16, win ? '#8af0c9' : '#ff7c64');
  } else if (g.pressure >= 90 || g.forced) {
    c.save();
    c.translate(171, 218);
    c.rotate(-0.055);
    paint(c, 'M-58-13L57-13L52 14L-55 14Z', red, 3);
    label(c, g.forced ? '火控系统失效' : '警告　即将失控', 0, 1, 14, paper);
    c.restore();
  }
}

/** Draw one frame on a 342 x 480 logical canvas. `time` is animation time in seconds. */
export function draw(ctx: CanvasRenderingContext2D, g: Game, time: number): void {
  const c: Pen = ctx;
  const t = Number.isFinite(time) ? time : 0;
  c.save();
  c.clearRect(0, 0, 342, 480);
  c.fillStyle = '#282537';
  c.fillRect(0, 0, 342, 480);
  city(c);
  radio(c, g, t);

  const mouthY = 140 + Math.max(0, Math.min(1, g.distance)) * 215;
  const centerY = mouthY - 19;
  const near = 1 - Math.max(0, Math.min(1, g.distance));
  outlet(c, g, t);
  lane(c, t, near);
  portions(c, g, t, 171);
  monster(c, g, t, centerY);
  marks(c, g, t);
  captions(c, g);
  bubble(c, g, centerY);

  c.restore();
}

export type { Game } from '../game';
