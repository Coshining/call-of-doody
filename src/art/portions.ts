import { PARAMETERS, type Game, type Portion } from '../game';
import { line, oval, paint, paper, type Pen } from './ink';

const outletY = 190;
const attachedY = outletY - 3;
const startY = 324;
const violet = '#7440ee';
const lime = '#c1ff45';
const pink = '#ff4986';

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
  c.setLineDash([1, 5, 6, 5]);
  c.lineDashOffset = -time * 15;
  c.globalAlpha *= 0.5;
  line(c, guide, 1.5, violet);
  c.restore();
}

function tailY(portion: Portion, elapsed: number): number {
  const { tail } = portion;
  if (tail === 'pellet') return fieldY(portion.top);
  if (tail === 'attached') return attachedY;
  // 从脱离时的轮廓继续下落，不跳回已经下移的模拟尾端。
  return attachedY + (elapsed - tail.detachedAt) * portion.speed * (startY - outletY);
}

function candyDot(c: Pen, width: number, height: number, phase: number): void {
  c.translate(0, height / 2);
  c.scale(width / 11, height / 9);
  c.transform(1, 0, 0.22 * Math.sin(phase), 1, 0, 0);
  paint(c, 'M-5.5 0Q-5.5-4.5 0-4.5Q5-4.5 5.5 0Q6 4.5 0 4.5Q-5 4.5-5.5 0Z', violet, 2.4);
  oval(c, -0.8, -1, 4.5, 3.2, lime);
  oval(c, -2.3, -2, 1.6, 1.1, paper);
  oval(c, 3, 2, 1.2, 0.8, pink);
}

function segment(c: Pen, portion: Portion, top: number, bottom: number, time: number): void {
  const height = bottom - top;
  if (height <= 0) return;
  const phase = time * 13 + portion.top * 6;
  c.save();
  c.translate(171, top);
  if (portion.tail === 'pellet') {
    candyDot(c, portion.width, height, phase);
    c.restore();
    return;
  }
  const wobble = Math.sin(phase) * (portion.forced ? 5 : 2);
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
  lane.rect(0, attachedY, 342, mouthY - attachedY);
  c.clip(lane);
  for (const portion of g.portions) {
    if (portion.length <= 0) continue;
    let top = tailY(portion, g.elapsed);
    let bottom = fieldY(portion.bottom);
    if (portion.tail !== 'pellet' && portion.contact === 'hit') {
      bottom = mouthY;
      if (g.mouth === 'swallow') {
        top = mouthY - (mouthY - top) * g.mouthRemaining / PARAMETERS.swallowDuration;
      }
    }
    segment(c, portion, top, bottom, time);
  }
  c.restore();
}
