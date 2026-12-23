export type Pen = CanvasRenderingContext2D;

export const ink = '#201c2b';
export const paper = '#fff8dd';
export const gold = '#ffd450';
export const red = '#ff5544';
export const mint = '#77efd0';

// 只缓存固定轮廓。随帧形变的笔画直接传入 Path2D。
const contours = new Map<string, Path2D>();

export function contour(d: string): Path2D {
  let shape = contours.get(d);
  if (!shape) {
    shape = new Path2D(d);
    if (contours.size < 256) contours.set(d, shape);
  }
  return shape;
}

export function paint(c: Pen, d: string | Path2D, color: string, width = 0, edge = ink): void {
  const shape = typeof d === 'string' ? contour(d) : d;
  if (color) {
    c.fillStyle = color;
    c.fill(shape);
  }
  if (width) {
    c.lineWidth = width;
    c.strokeStyle = edge;
    c.stroke(shape);
  }
}

export function line(c: Pen, d: string | Path2D, width = 3, color = ink): void {
  paint(c, d, '', width, color);
}

export function oval(c: Pen, x: number, y: number, rx: number, ry: number, color: string, width = 0): void {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  paint(c, p, color, width);
}

export function both(c: Pen, draw: (side: number) => void): void {
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    draw(sign);
    c.restore();
  }
}

export function label(c: Pen, text: string, x: number, y: number, size: number, color = ink): void {
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `900 ${size}px "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif`;
  c.fillText(text, x, y);
}

let screen: Path2D | undefined;

export function dots(c: Pen, mask: string, color: string): void {
  if (!screen) {
    screen = new Path2D();
    for (let y = 0; y < 400; y += 5) {
      for (let x = y % 10 ? 1 : 5; x < 342; x += 8) {
        screen.moveTo(x + 1.35, y);
        screen.arc(x, y, 1.35, 0, Math.PI * 2);
      }
    }
  }
  c.save();
  c.clip(contour(mask));
  paint(c, screen, color);
  c.restore();
}

export function hazard(c: Pen, y: number): void {
  c.save();
  c.translate(0, y);
  c.fillStyle = ink;
  c.fillRect(0, 0, 342, 12);
  for (let x = -6; x < 342; x += 20) {
    paint(c, 'M0 10L5 2H16L11 10Z', gold);
    c.translate(20, 0);
  }
  c.restore();
}
