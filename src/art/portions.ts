import type { Game, Portion } from '../game';
import { line, oval, paint, type Pen } from './ink';

const outletY = 190;
const startY = 324;

/** 距离、产物上下沿和引导线共用一条轴，嘴的局部原点就是上唇。 */
export function fieldY(distance: number): number {
  return outletY + (startY - outletY) * distance;
}

export function lane(c: Pen, mouthY: number, time: number): void {
  if (mouthY <= outletY) return;
  const guide = new Path2D();
  guide.moveTo(171, outletY);
  guide.lineTo(171, mouthY);
  c.save();
  c.setLineDash([5, 7]);
  c.lineDashOffset = -time * 15;
  line(c, guide, 1.5, '#b96b4e80');
  c.restore();
}

function segment(c: Pen, portion: Portion, wobble: number): void {
  const top = fieldY(portion.top);
  const height = fieldY(portion.bottom) - top;
  if (height <= 0) return;
  const half = portion.width / 2;
  const cap = Math.min(half, height / 2);
  const shape = new Path2D();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(-half, 0, -half, cap);
  shape.quadraticCurveTo(-half + wobble, height / 2, -half, height - cap);
  shape.quadraticCurveTo(-half, height, 0, height);
  shape.quadraticCurveTo(half, height, half, height - cap);
  shape.quadraticCurveTo(half + wobble, height / 2, half, cap);
  shape.quadraticCurveTo(half, 0, 0, 0);
  shape.closePath();

  c.save();
  c.translate(171, top);
  paint(c, shape, portion.forced ? '#e15e40' : '#954039', Math.min(3.2, height));
  c.clip(shape);
  c.scale(half / 10, height / 40);
  paint(c, 'M-8 9Q-6 0 4 4Q9 11 6 22Q9 37-3 36Q-9 33-7 22Z', '#d67a4c');
  paint(c, 'M-9 15Q-3 20 4 15Q0 24-9 15M-3 27Q4 30 9 23Q5 34-3 27', '#883637');
  oval(c, -3, 10, 2.4, 3.4, '#ffcb83');
  c.restore();
}

export function portions(c: Pen, g: Game, time: number, mouthY: number): void {
  if (!g.portions.length || mouthY <= outletY) return;
  c.save();
  const lane = new Path2D();
  lane.rect(0, outletY, 342, mouthY - outletY);
  c.clip(lane);
  for (const portion of g.portions) {
    const wobble = Math.sin(time * 13 + portion.top * 6) * (portion.forced ? 5 : 2);
    segment(c, portion, wobble);
  }
  c.restore();
}
