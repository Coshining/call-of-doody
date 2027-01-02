import { both, gold, ink, line, paint, paper, type Pen } from '../ink';
import type { BossPattern } from './state';

function star(c: Pen, x: number, y: number, radius: number, color: string): void {
  const path = new Path2D();
  for (let index = 0; index < 8; index += 1) {
    const angle = -Math.PI / 2 + index * Math.PI / 4;
    const reach = index % 2 === 0 ? radius : radius * 0.38;
    const px = x + Math.cos(angle) * reach;
    const py = y + Math.sin(angle) * reach;
    if (index === 0) path.moveTo(px, py);
    else path.lineTo(px, py);
  }
  path.closePath();
  paint(c, path, color, 1.6);
}

/** 01 首次吞下后，餐巾挂在右侧胸腹，避开张嘴轮廓和中央接食点。 */
export function drawNapkin(c: Pen): void {
  c.save();
  c.translate(76, 62);
  c.rotate(0.08);
  paint(c, 'M-11-4Q0-9 11-4L9 18Q0 23-9 18Z', paper, 2.8);
  line(c, 'M-9 1Q0-3 9 1', 1.8, '#877762');
  line(c, 'M0 2V10M-5 13H5', 1.6, '#877762');
  paint(c, 'M-3-5H3V0H-3Z', gold, 1.4);
  c.restore();
}

/** 03 主动夹断时，左下通讯窗角落的铅笔同步断成两截。 */
export function drawBrokenPencil(c: Pen): void {
  c.save();
  c.translate(18, 101);
  c.rotate(-0.1);
  paint(c, 'M0-3H20L24 0L20 2L23 4H0Z', '#f4c74a', 2.2);
  paint(c, 'M19-2L24 0L19 2Z', '#7a5b34', 1.4);
  line(c, 'M5 0H15', 1.4, '#b28020');
  line(c, 'M25-5L27-3M24 5L26 3', 1.5, '#7a5b34');
  c.save();
  c.translate(29, -2);
  c.rotate(-0.16);
  paint(c, 'M0-3L3-1L1 1L4 3H13L20 0L13-3Z', '#f4c74a', 2.2);
  paint(c, 'M13-2L20 0L13 2Z', '#7a5b34', 1.4);
  paint(c, 'M18-1L24 0L18 1Z', ink, 1.2);
  c.restore();
  c.restore();
}

/** 05：绕头的静态星环，减少动态时仍保留完整提示。 */
export function drawStun(c: Pen): void {
  c.save();
  both(c, () => star(c, 58, -10, 7, gold));
  star(c, 0, -42, 8, gold);
  line(c, 'M-48 -2Q0 -34 48 -2', 2.2, gold);
  c.restore();
}

/** 09：抿嘴时从眼下垂落的泪痕，不触碰嘴型与接食点。 */
export function drawTears(c: Pen): void {
  c.save();
  both(c, () => {
    line(c, 'M78 32L69 50', 3, '#78d8ff');
    paint(c, 'M66 48Q72 61 66 67Q60 61 66 48Z', '#78d8ff', 1.8);
    line(c, 'M64 60L65 63', 1.4, paper);
  });
  c.restore();
}

/** 15：圆纹表示稳轮，锯齿纹预告急爬轮；都画在腹部，避开嘴部。 */
export function drawBossPattern(c: Pen, pattern: BossPattern): void {
  if (pattern === 'none') return;
  c.save();
  if (pattern === 'calm') {
    const outer = new Path2D();
    outer.ellipse(0, 77, 34, 10, 0, 0, Math.PI * 2);
    line(c, outer, 3, gold);
    const inner = new Path2D();
    inner.ellipse(0, 77, 19, 6, 0, 0, Math.PI * 2);
    line(c, inner, 2.2, paper);
  } else {
    line(c, 'M-35 70L-21 79L-7 70L7 79L21 70L35 79', 3.2, gold);
    line(c, 'M-29 82L-15 73L-1 82L13 73L27 82', 2.4, '#ff9a21');
  }
  c.restore();
}
