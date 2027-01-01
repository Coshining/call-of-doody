import { ink, line, paint, paper, type Pen } from '../ink';

/** 01 首次吞下后，怪物胸前多出餐巾。嘴仍保留在轮廓最高点。 */
export function drawNapkin(c: Pen, mouthY: number): void {
  c.save();
  c.translate(171, mouthY + 24);
  paint(c, 'M-13 0Q0-7 13 0L9 25H-9Z', paper, 3);
  line(c, 'M0 0L0 8M-9 11L9 11', 2, '#877762');
  line(c, 'M-7 3L7 3', 1.4, '#877762');
  c.restore();
}

/** 03 主动夹断时，通讯窗角落的铅笔同步断成两截。 */
export function drawBrokenPencil(c: Pen): void {
  c.save();
  c.translate(214, 38);
  c.rotate(-0.28);
  paint(c, 'M0-2H36L39 2L36 6H0ZM31 0L38 2L33 8L28 3Z', '#f4c74a', 2.2);
  paint(c, 'M28 3L38 2L35 7L27 6Z', '#7a5b34', 1.5);
  line(c, 'M9 2L9 7', 1.8, ink);
  line(c, 'M-8 2L2 3M-8 6L2 5', 1.6, ink);
  c.restore();
}
