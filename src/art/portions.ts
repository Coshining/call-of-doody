import { getLevel, PARAMETERS, type Game, type Portion } from '../game';
import { both, gold, ink, line, oval, paint, paper, type Pen } from './ink';
import { isThickPortion } from './performance/state';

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

export function lane(c: Pen, mouthY: number, time: number, speedBoost = false): void {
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
  if (speedBoost && mouthY - outletY >= 48) speedChevrons(c);
}

function speedChevrons(c: Pen): void {
  c.save();
  for (const x of [146, 196]) {
    c.save();
    c.translate(x, outletY + 8);
    for (let index = 0; index < 3; index += 1) {
      line(c, 'M-6 0L0 6L6 0', 3, gold);
      c.translate(0, 13);
    }
    c.restore();
  }
  c.restore();
}

/** 10：菇形等待标记带倒计时环，箭头指向即将落下的续段轨道。 */
export function continuationMarker(c: Pen, game: Game): void {
  const pending = game.level.continuation;
  if (!pending) return;
  const delay = getLevel('10')?.continuationDelay ?? 0.5;
  const progress = delay > 0 ? Math.max(0, Math.min(1, 1 - pending.remaining / delay)) : 1;
  c.save();
  c.translate(146, outletY + 14);
  const track = new Path2D();
  track.arc(0, 0, 19, -Math.PI / 2, Math.PI * 1.5);
  line(c, track, 2.2, '#877762');
  if (progress > 0) {
    const arc = new Path2D();
    arc.arc(0, 0, 19, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    line(c, arc, 3.2, gold);
  }
  paint(c, 'M-13 3Q-13-9 0-9Q13-9 13 3Q13 12 0 12Q-13 12-13 3Z', pink, 3);
  paint(c, 'M-5-5Q-4-8 0-8Q4-8 5-5L3 1H-3Z', paper);
  c.fillStyle = paper;
  c.fillRect(-2, 1, 4, 8);
  line(c, 'M16 0L25 0M20-4L25 0L20 4', 2.5, gold);
  c.restore();
}

function tailY(portion: Portion, elapsed: number): number {
  const { tail } = portion;
  if (tail === 'pellet') return fieldY(portion.top);
  if (tail === 'attached') return attachedY;
  // 从脱离时的轮廓继续下落，不跳回已经下移的模拟尾端。
  return attachedY + (elapsed - tail.detachedAt) * portion.speed * (startY - outletY);
}

function candyDot(c: Pen, width: number, height: number, phase: number, thick: boolean): void {
  if (thick) {
    const halo = new Path2D();
    halo.ellipse(0, height / 2, width / 2 + 4, height / 2 + 4, 0, 0, Math.PI * 2);
    line(c, halo, 3, gold);
  }
  c.translate(0, height / 2);
  c.scale(width / 11, height / 9);
  c.transform(1, 0, 0.22 * Math.sin(phase), 1, 0, 0);
  paint(c, 'M-6.7 0Q-6.7-6 0-6Q6.2-6 6.7 0Q7.2 6 0 6Q-6.2 6-6.7 0Z', violet, 2.2);
  oval(c, -0.4, -0.4, 3.8, 3.4, lime);
  oval(c, -2, -2, 1.5, 1.1, paper);
  oval(c, 3.5, 2.5, 1, 0.8, pink);
}

function shell(c: Pen, portion: Portion, pitch: number, sway: number): void {
  c.save();
  const scale = portion.width / 30;
  c.transform(scale, 0, sway * scale, pitch / 18, 0, 0);
  paint(c, 'M-7-9C-19-8-17 7-8 9H7C18 7 18-8 8-9Z', violet, 2.8);
  paint(c, 'M-7-8C-17-7-16 5-9 6L-6 1L7-4Q14-5 13 2Q17-7 7-8Z', portion.forced ? pink : lime);
  line(c, 'M-12-2Q-12-4-10-5', 2.3, paper);
  oval(c, 11, 3, 1.6, 1.2, portion.forced ? lime : pink);
  c.restore();
}

function wink(c: Pen, forced: boolean, thick: boolean): void {
  if (thick) {
    const halo = new Path2D();
    halo.ellipse(0, 0, 23, 15, 0, 0, Math.PI * 2);
    line(c, halo, 3.2, gold);
  }
  paint(c, 'M-9-11H9C21-9 18 10 5 11H-5C-18 10-21-9-9-11Z', violet, 3);
  paint(c, 'M-9-10H9Q18-8 14 2Q8 7-10 6Q-16 5-15-3Q-14-9-9-10Z', forced ? pink : lime);
  line(c, 'M-13-3Q-13-6-10-7', 2.2, paper);
  paint(c, 'M-8-12H8L11-4Q13 9 0 9Q-13 9-11-4Z', ink);
  oval(c, -4, -2, 2, 3.1, paper);
  line(c, 'M6-5L2-2L6-1', 2, pink);
  line(c, 'M-3 3Q0 7 4 2', 2, lime);
}

function burstFins(c: Pen, sway: number): void {
  both(c, side => {
    c.translate(2 * side * sway, 0);
    paint(c, 'M12-5L26-13L23-4L30-5L14 9Z', pink, 2.6);
    paint(c, 'M16-1L22-7L20 0L24-1L16 5Z', paper);
  });
}

function signal(c: Pen, dash: boolean, forced: boolean): void {
  if (!dash) {
    oval(c, 0, 0, 3.8, 3.8, forced ? pink : lime);
    oval(c, -1.2, -1.4, 1.3, 1, paper);
  } else if (forced) {
    paint(c, 'M0-10H4L1-2H4L-4 10L-1 2H-4Z', lime);
  } else {
    line(c, 'M1-5L-1 5', 6, lime);
    line(c, 'M0-5L-0.5-2', 1.8, paper);
  }
}

function candyWire(c: Pen, portion: Portion, height: number, phase: number, thick: boolean): void {
  const clip = new Path2D();
  clip.rect(-40, 0, 80, height);
  c.clip(clip);
  const spacing = Math.min(1, 0.6 + portion.width / 75);
  const core = Math.max(4.5, Math.min(8, portion.width * 0.29));

  let edge = height;
  if (portion.width >= 25) {
    c.save();
    c.translate(0, edge - 11);
    c.scale(portion.width / 30, 1);
    wink(c, portion.forced, thick);
    c.restore();
    edge -= 22;
  }

  // 自下而上重复「点划点」（R，收到），新的一节从出口长出。
  for (let i = 0; edge > 0; i++) {
    const dash = i % 3 === 1;
    const pitch = (dash ? 26 : 16) * spacing;
    const sway = Math.sin(phase - i * 1.8) * (portion.forced ? 0.34 : 0.16);
    c.save();
    c.translate(0, edge - pitch / 2);
    if (portion.forced && dash) burstFins(c, sway);
    shell(c, portion, pitch, sway);
    // 墨芯不跟糖壳摆动，相邻节上下各压 1 像素，亮纹仅占中间约一半。
    c.fillStyle = ink;
    c.fillRect(-core, -pitch / 2 - 1, 2 * core, pitch + 2);
    c.scale(Math.min(1, (core - 3) / 4), spacing);
    signal(c, dash, portion.forced);
    c.restore();
    edge -= pitch;
  }
}

function segment(c: Pen, portion: Portion, top: number, bottom: number, time: number, thick: boolean): void {
  const height = bottom - top;
  if (height <= 0) return;
  const phase = time * 13 + portion.top * 6;
  c.save();
  c.translate(171, top);
  if (portion.tail === 'pellet') candyDot(c, portion.width, height, phase, thick);
  else candyWire(c, portion, height, phase, thick);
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
    if (g.handoffRemaining && portion.contact !== 'falling') continue;
    const thick = isThickPortion(g, portion.width);
    let top = tailY(portion, g.elapsed);
    let bottom = fieldY(portion.bottom);
    if (portion.tail !== 'pellet' && portion.contact === 'hit') {
      bottom = mouthY;
      if (g.mouth === 'swallow') {
        top = mouthY - (mouthY - top) * g.mouthRemaining / PARAMETERS.swallowDuration;
      }
    }
    segment(c, portion, top, bottom, time, thick);
  }
  c.restore();
}
