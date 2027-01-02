import { both, gold, line, oval, paint, paper, type Pen } from '../ink';
import { fieldY } from '../portions';
import type { PerformanceState } from '../performance/state';

const outletY = fieldY(0);
const rainbow = ['#ff5b73', '#ffb23d', '#ffe86b', '#77efd0', '#5cc8ff', '#b98cff'];

function bench(c: Pen, time: number): void {
  const bounce = Math.sin(time * 7) * 1.2;
  c.save();
  c.translate(45, outletY + 46 + bounce);
  line(c, 'M-20 8L-25 28M22 8L27 28', 4.5, '#774454');
  paint(c, 'M-32-4H31L36 3L31 10H-32L-37 3Z', '#c88a4e', 3.2);
  line(c, 'M-25 2H26', 2, '#f4c78e');
  line(c, 'M-12 22H-16M16 22H12', 3, '#9b5051');
  for (let index = 0; index < 3; index += 1) {
    const y = 11 + index * 5;
    line(c, `M-8 ${y}H6L0 ${y + 2}H-8`, 2.2, '#a4ae70');
  }
  c.restore();
  c.save();
  line(c, 'M55 215L55 201M50 206L55 199L60 206', 2.5, gold);
  c.restore();
}

function springboard(c: Pen, time: number): void {
  const tilt = Math.sin(time * 6) * 0.035;
  c.save();
  c.translate(297, outletY + 45);
  c.rotate(-0.15 + tilt);
  paint(c, 'M-29-4H26L32 4L26 12H-29L-35 4Z', '#c88a4e', 3.2);
  line(c, 'M-21 0H22M-18 7H18', 2, '#f4c78e');
  paint(c, 'M23-3L35 4L23 11Z', gold, 2);
  c.restore();
  c.save();
  c.translate(288, outletY + 66);
  for (let index = 0; index < 3; index += 1) {
    const y = index * 6;
    line(c, `M-11 ${y}H11L4 ${y + 3}H-4L-11 ${y}`, 2.4, '#a4ae70');
  }
  paint(c, 'M-18 18H18L13 26H-13Z', '#9b5051', 3);
  c.restore();
  c.save();
  c.globalAlpha *= 0.9;
  for (const x of [270, 314]) {
    line(c, `M${x} ${outletY + 18}L${x} ${outletY + 4}`, 2.6, gold);
    line(c, `M${x - 5} ${outletY + 9}L${x} ${outletY + 2}L${x + 5} ${outletY + 9}`, 2.6, gold);
  }
  c.restore();
}

function trench(c: Pen): void {
  c.save();
  paint(c, 'M0 365Q38 351 83 363L97 395H0Z', '#6f4d44', 3);
  paint(c, 'M259 363Q302 350 342 365V395H245Z', '#6f4d44', 3);
  line(c, 'M7 380Q42 370 84 379M258 379Q300 369 337 380', 3, '#c18a63');
  line(c, 'M14 390H86M256 390H326', 2.5, '#493348');
  paint(c, 'M24 365L30 358L35 367ZM306 364L312 356L318 366Z', '#ffd450', 2);
  c.restore();
}

function rainbowScene(c: Pen, time: number): void {
  c.save();
  c.translate(171, 205);
  c.globalAlpha *= 0.78;
  for (let index = 0; index < rainbow.length; index += 1) {
    const arc = new Path2D();
    arc.arc(0, 0, 42 + index * 8, Math.PI, Math.PI * 2);
    line(c, arc, 6, rainbow[index]);
  }
  c.restore();
  c.save();
  c.translate(171, 0);
  both(c, () => {
    c.save();
    c.translate(52, 166);
    c.globalAlpha *= 0.92;
    paint(c, 'M-22 8Q-24-6-10-8Q-6-22 10-17Q25-20 28-5Q42-2 38 12H-22Z', paper, 2.6);
    line(c, 'M-8 0Q0-4 8 0', 2, '#8bdcf5');
    oval(c, 83, 34, 4, 4 + Math.sin(time * 3) * 0.8, '#ffe86b', 1.4);
    oval(c, 102, 53, 3, 3, '#ff5b73', 1.2);
    c.restore();
  });
  c.restore();
}

function mushroomScene(c: Pen, time: number): void {
  const bob = Math.sin(time * 4) * 0.7;
  c.save();
  c.translate(46, outletY + 18 + bob);
  oval(c, 0, 18, 17, 4, '#493348');
  paint(c, 'M-17 13H17L12 23H-12Z', '#9b5051', 2.8);
  line(c, 'M-11 15H11', 1.8, '#ffbc68');
  for (const [x, h, color] of [[-9, 25, '#ff4986'], [0, 33, '#ffd450'], [9, 23, '#ff8975']] as const) {
    line(c, `M${x} 13V${13 - h}`, 5.5, paper);
    line(c, `M${x} 11V${15 - h}`, 2, '#d8c9a7');
    paint(c, `M${x - 7} ${15 - h}Q${x} ${5 - h} ${x + 7} ${15 - h}Q${x} ${20 - h}${x - 7} ${15 - h}Z`, color, 2.4);
    oval(c, x - 2, 13 - h, 1.3, 1.3, paper);
  }
  c.restore();
}

export function drawLevelScene(c: Pen, time: number, perf: PerformanceState): void {
  const at = perf.reducedMotion ? 0 : time;
  if (perf.levelLook === 'bench') {
    bench(c, at);
    springboard(c, at);
  } else if (perf.levelLook === 'trench') {
    trench(c);
  } else if (perf.levelLook === 'rainbow') {
    rainbowScene(c, at);
  } else if (perf.levelLook === 'mushroom') {
    mushroomScene(c, at);
  }
}
