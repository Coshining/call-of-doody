import type { Game } from '../game';
import { ink, line, oval, paint, type Pen } from './ink';

const outlet = 140;
const travel = 215;

function segment(c: Pen, x: number, top: number, bottom: number, width: number, wobble: number, forced: boolean): void {
  const height = Math.max(9, bottom - top);
  const half = Math.max(5, width / 2);
  const pinch = height < 22 ? 0.7 : 1;
  const path = `M${-half * 0.55} 0Q${-half * 1.12} ${height * 0.12} ${-half} ${height * 0.28}
    Q${-half * 1.08} ${height * 0.48} ${-half * pinch} ${height * 0.56}
    Q${-half * 0.92} ${height * 0.76} ${-half * 0.68} ${height * 0.91}
    Q0 ${height * 1.08} ${half * 0.68} ${height * 0.91}
    Q${half * 0.92} ${height * 0.74} ${half * pinch} ${height * 0.56}
    Q${half * 1.08} ${height * 0.38} ${half} ${height * 0.25}
    Q${half * 0.9} ${height * 0.08} ${half * 0.5} 0Z`;
  c.save();
  c.translate(x + wobble, top);
  c.rotate(wobble * 0.009);
  paint(c, path, forced ? '#f26a4f' : '#a94f45', 3.5);
  paint(c, `M${-half * 0.47} ${height * 0.13}Q${-half * 0.21} ${height * 0.02} ${half * 0.16} ${height * 0.12}`, '#d88464');
  paint(c, `M${-half * 0.45} ${height * 0.23}Q${-half * 0.63} ${height * 0.42} ${-half * 0.38} ${height * 0.53}
    Q${-half * 0.62} ${height * 0.72} ${-half * 0.35} ${height * 0.83}Q0 ${height} ${half * 0.43} ${height * 0.84}
    Q${half * 0.63} ${height * 0.65} ${half * 0.38} ${height * 0.51}Q${half * 0.63} ${height * 0.34} ${half * 0.45} ${height * 0.23}Z`, '#d27a5d');
  line(c, `M${-half * 0.28} ${height * 0.35}Q0 ${height * 0.41} ${half * 0.2} ${height * 0.34}
    M${-half * 0.24} ${height * 0.65}Q0 ${height * 0.7} ${half * 0.2} ${height * 0.64}`, 1.6, '#763b42');
  oval(c, -half * 0.22, height * 0.21, 2.2, 1.5, '#ffbd83');
  c.restore();
}

export function portions(c: Pen, g: Game, time: number, outletX: number): void {
  for (let index = 0; index < g.portions.length; index += 1) {
    const portion = g.portions[index];
    const yTop = outlet + portion.top * travel;
    const yBottom = outlet + portion.bottom * travel;
    const wobble = Math.sin(time * 13 + index * 1.9) * (portion.forced ? 5 : 2);
    const visibleTop = Math.min(yTop, yBottom);
    const visibleBottom = Math.max(yTop, yBottom);
    segment(c, outletX, visibleTop, visibleBottom, portion.width, wobble, portion.forced);
  }
}
