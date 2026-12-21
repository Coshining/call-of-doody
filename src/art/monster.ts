import { PARAMETERS, type Game } from '../game';
import { both, contour, gold, ink, label, line, mint, oval, paint, paper, type Pen } from './ink';

const shade = '#2cbaa3';
const deep = '#187e80';
const light = '#ddffeb';

function limbs(c: Pen, walk: number): void {
  both(c, side => {
    c.save();
    c.translate(0, side * walk * 5);
    paint(c, 'M43 69C69 56 93 86 76 94Q58 100 37 81Z', shade, 4);
    line(c, 'M67 93L65 88M74 91L71 87', 2.5);
    c.translate(0, -side * walk * 10);
    paint(c, 'M78 14Q96 26 111 12C135 11 117 61 85 51Z', shade, 4);
    paint(c, 'M99 24Q128 1 116 31Q110 40 95 39Z', mint);
    line(c, 'M110 19L115 24M103 24L108 29', 2.5);
    c.restore();
    paint(c, 'M61-18Q93-21 101-48Q114 1 78 12Z', '#ef9031', 4.5);
    paint(c, 'M70-17Q92-19 101-40Q97-9 75-3Z', gold);
    line(c, 'M86-22L94-15M94-30L100-25', 2.5);
    line(c, 'M74-14L81-17', 3, paper);
  });
}

function body(c: Pen, fullness: number): void {
  const shape = `M0-29Q17-28 35-40Q73-54 86 0C128 60 81 92 0 89
    C-80 95-126 56-86 0Q-74-53-35-40Q-17-28 0-29Z`;
  paint(c, shape, mint, 5);
  c.save();
  c.clip(contour(shape));
  paint(c, 'M-109 13Q-84 73 0 68Q78 75 110 13V100H-110Z', shade);
  paint(c, 'M-100 49Q0 109 100 49V100H-100Z', deep);
  oval(c, 0, 76, 49 + fullness * 20, 13 + fullness * 9, '#bdf7be');
  both(c, () => {
    oval(c, 80, 5, 5, 7, shade);
    oval(c, 89, 15, 3, 4, shade);
    line(c, 'M95 32Q97 22 91 17', 4, light);
    paint(c, 'M13-26L23-14L30-29L36-20L49-41Z', shade);
  });
  c.restore();
  line(c, shape, 4.5);
  line(c, 'M-11-20Q-4-18 2-19M10-20L11-20', 4, light);
}

function eyes(c: Pen, hungry: boolean, miss: boolean): void {
  both(c, side => {
    if (hungry) {
      oval(c, 52, -19, 25, 27, '#fffdf1', 4);
      oval(c, 48, -22, 16, 20, ink);
      oval(c, 51, -14, 9, 6, '#455162');
      c.save();
      c.translate(47 + 3 * side, -26);
      paint(c, 'M0-10Q1-2 9 0Q2 1 0 10Q-1 2-9 0Q-2-2 0-10Z', '#fff');
      oval(c, 6, 11, 2.7, 2.7, '#fff');
      c.restore();
      line(c, 'M39-50L47-53', 3.5);
    } else if (miss) {
      line(c, 'M64-27L42-14L64-7', 5);
    } else {
      line(c, 'M36-11Q48-32 64-14', 5);
      line(c, 'M64-13L69-17', 3);
    }
    oval(c, 68, 13, 14, 7, '#ff8975');
    line(c, 'M60 14L64 10M68 16L72 11M76 15L78 12', 2.5, '#be4551');
  });
}

function open(c: Pen, time: number): void {
  c.save();
  c.scale(1, 1 + 0.045 * Math.sin(time * 5));
  const jaw = 'M-52 15Q-45-1 0 0Q48-2 52 15C58 50 31 68 0 68C-34 68-58 45-52 15Z';
  paint(c, jaw, '#451934', 5);
  c.save();
  c.clip(contour(jaw));
  oval(c, 0, 22, 34, 20, ink);
  paint(c, 'M-49 57Q-36 25 0 44Q31 26 49 58L27 75H-33Z', '#fa5266', 3);
  paint(c, 'M-33 48Q-16 37 0 47Q19 37 35 48Q4 44 0 57Q-6 44-33 48', '#ff9281');
  line(c, 'M-22 49L-16 48', 4, paper);
  both(c, () => {
    paint(c, 'M14-3Q21 39 36 2ZM32 61L39 42Q42 39 49 55Z', paper, 3);
  });
  c.restore();
  line(c, jaw, 4.5);
  // 嘴角挂着的一滴口水，避开正中的接食点。
  c.translate(-43, 48);
  c.scale(1, 1 + 0.14 * Math.sin(time * 4));
  paint(c, 'M0-5Q11 1 5 16C4 27-9 24-5 14Q-2 7-5 1Z', '#87eeff', 2.5);
  line(c, 'M0 13L0 16', 2, '#fff');
  c.restore();
}

function eat(c: Pen, chew: number, swallow: number, won: boolean): void {
  both(c, side => {
    c.translate(chew * side * 6, 0);
    paint(c, 'M34 10C82-10 91 57 47 53Q25 47 34 10Z', mint);
    line(c, 'M38 5Q22 15 40 23M75 26Q74 40 61 43', 3.5);
    line(c, 'M50 11L58 10', 4, light);
    if (swallow === 0) line(c, 'M107 13L114 22L108 30M115 11L120 17', 3);
  });
  if (won) {
    paint(c, 'M-25 8Q0 17 25 8Q0 52-25 8Z', '#fa5266', 4);
  } else if (swallow > 0) {
    oval(c, 0, 8, 8, 6, ink);
    const y = 24 + 44 * swallow;
    oval(c, 0, y, 22, 17, shade);
    oval(c, 0, y - 4, 22, 16, mint);
    oval(c, -7, y - 10, 6, 2, light);
  } else {
    c.translate(chew * 5, chew * 3);
    line(c, 'M-25 4Q-7-1 0 9Q9-1 25 5', 5);
    line(c, 'M-7 18Q0 22 7 18', 2.5);
  }
}

export function monster(c: Pen, g: Game, t: number, mouthY: number): void {
  const hungry = g.mouth === 'open' && g.phase !== 'won';
  const chew = g.mouth === 'chew' ? Math.sin(t * 15) : 0;
  const swallow = g.mouth === 'swallow' ? 1 - g.mouthRemaining / PARAMETERS.swallowDuration : 0;
  const squash = 0.04 * chew + 0.08 * Math.sin(swallow * Math.PI);
  const fullness = g.fullness / 100;
  const walk = hungry ? Math.sin(t * 6) : 0;
  c.save();
  c.translate(171, mouthY);
  c.scale(1 + fullness * 0.1 + squash, 1 - squash + walk * 0.023);
  limbs(c, walk);
  body(c, fullness);
  eyes(c, hungry, g.feedback === 'miss');
  if (hungry) open(c, t);
  else eat(c, chew, swallow, g.phase === 'won');
  c.restore();
}

export function bubble(c: Pen, g: Game, mouthY: number): void {
  if (g.phase !== 'playing') return;
  const below = mouthY < 286;
  const words = g.feedback === 'miss' ? '没接住！' : g.mouth === 'swallow' ? '咕咚！'
    : g.mouth === 'chew' ? '嚼嚼…' : g.distance < 0.25 ? '开咬！' : g.fullness > 0 ? '还要！' : '饿扁啦！';
  c.save();
  c.translate(266, below ? mouthY + 139 : mouthY - 103);
  c.rotate(below ? -0.07 : 0.07);
  c.save();
  if (below) c.scale(1, -1);
  const balloon = 'M-29 19C-72 7-53-24-9-24C59-29 74 22 14 22L-7 22L-36 39Z';
  c.translate(2, 3);
  paint(c, balloon, ink, 4);
  c.translate(-2, -3);
  paint(c, balloon, g.feedback === 'miss' ? gold : paper, 3.5);
  c.restore();
  label(c, words, 1, 0, 18);
  c.restore();
}
