import { gold, ink, line, mint, oval, paint, paper, red, type Pen } from '../ink';

const violet = '#7440ee';
const sky = '#78d8ff';
const wood = '#b7782d';
const woodEdge = '#7a4b1f';
const mouthInk = '#451934';

type Mouth = 'open' | 'pucker' | 'closed';

function clamp01(value: number): number { return Math.max(0, Math.min(1, value)); }

function smooth(value: number): number { return value * value * (3 - 2 * value); }

function cycle(reduced: boolean, time: number, duration: number, rest = 0.55): number {
  return reduced ? rest : (time % duration) / duration;
}

function star(c: Pen, x: number, y: number, radius: number, color: string): void {
  const path = new Path2D();
  for (let index = 0; index < 8; index += 1) {
    const angle = -Math.PI / 2 + index * Math.PI / 4;
    const reach = index % 2 === 0 ? radius : radius * 0.4;
    const px = x + Math.cos(angle) * reach;
    const py = y + Math.sin(angle) * reach;
    if (index === 0) path.moveTo(px, py);
    else path.lineTo(px, py);
  }
  path.closePath();
  paint(c, path, color, 1.7);
}

function frame(c: Pen): void {
  c.clearRect(0, 0, 280, 150);
  c.fillStyle = paper;
  c.fillRect(0, 0, 280, 150);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const border = new Path2D();
  border.rect(2, 2, 276, 146);
  line(c, border, 4, ink);
}

function torso(c: Pen, x: number, y: number): void {
  paint(c, `M${x - 38} ${y - 8}Q${x - 58} ${y - 12} ${x - 60} ${y - 28}Q${x - 30} ${y - 52} ${x} ${y - 54}Q${x + 30} ${y - 52} ${x + 60} ${y - 28}Q${x + 58} ${y - 12} ${x + 38} ${y - 8}Q${x + 38} ${y + 26} ${x} ${y + 34}Q${x - 38} ${y + 26} ${x - 38} ${y - 8}Z`, mint, 4);
}

function eyes(c: Pen, x: number, y: number, kind: 'open' | 'squint'): void {
  if (kind === 'open') {
    oval(c, x - 15, y, 4, 5, ink);
    oval(c, x + 15, y, 4, 5, ink);
    return;
  }
  line(c, `M${x - 21} ${y}Q${x - 12} ${y - 7} ${x - 4} ${y}M${x + 4} ${y}Q${x + 12} ${y - 7} ${x + 21} ${y}`, 3, ink);
}

function mouth(c: Pen, x: number, y: number, kind: Mouth): void {
  if (kind === 'open') {
    paint(c, `M${x - 23} ${y - 5}Q${x} ${y - 24} ${x + 23} ${y - 5}Q${x} ${y + 17} ${x - 23} ${y - 5}Z`, mouthInk, 3);
    paint(c, `M${x - 8} ${y + 3}Q${x} ${y + 11} ${x + 8} ${y + 3}`, paper, 1.8);
    return;
  }
  if (kind === 'pucker') {
    paint(c, `M${x - 20} ${y - 4}Q${x} ${y - 11} ${x + 20} ${y - 4}Q${x} ${y + 9} ${x - 20} ${y - 4}Z`, mouthInk, 3);
    line(c, `M${x - 16} ${y}Q${x} ${y + 5} ${x + 16} ${y}`, 1.8, paper);
    return;
  }
  line(c, `M${x - 20} ${y}Q${x} ${y - 7} ${x + 20} ${y}`, 3, ink);
}

function monster(c: Pen, x: number, y: number, belly: number, pulse: number, kind: Mouth = 'open'): void {
  torso(c, x, y);
  oval(c, x, y + 6, 18 + belly * 7, 10 + belly * 5, '#bdf7be', 2);
  mouth(c, x, y - 26, kind);
  eyes(c, x, y - 41, kind === 'pucker' ? 'squint' : 'open');
  if (pulse > 0) {
    c.save();
    c.globalAlpha = pulse;
    line(c, `M${x - 32} ${y - 30}L${x + 32} ${y - 30}`, 3, gold);
    c.restore();
  }
}

function pellet(c: Pen, x: number, y: number, width: number): void {
  oval(c, x, y, width, width * 0.62, '#8a5a2b', 2.5);
  paint(c, `M${x - width * 0.5} ${y - width * 0.12}Q${x} ${y - width * 0.55} ${x + width * 0.45} ${y - width * 0.18}`, paper, 1.3);
}

function fullnessBar(c: Pen, x: number, y: number, width: number, ratio: number): void {
  c.fillStyle = '#d8c78f';
  c.fillRect(x, y - 5, width, 10);
  c.fillStyle = ratio >= 0.75 ? gold : mint;
  c.fillRect(x, y - 5, width * ratio, 10);
  const border = new Path2D();
  border.rect(x, y - 5, width, 10);
  line(c, border, 2, ink);
}

function calmPattern(c: Pen, x: number, y: number): void {
  const outer = new Path2D();
  outer.ellipse(x, y, 36, 11, 0, 0, Math.PI * 2);
  line(c, outer, 3, gold);
  const inner = new Path2D();
  inner.ellipse(x, y, 21, 6.5, 0, 0, Math.PI * 2);
  line(c, inner, 2.2, paper);
}

function rushPattern(c: Pen, x: number, y: number): void {
  line(c, `M${x - 36} ${y - 5}L${x - 22} ${y + 5}L${x - 8} ${y - 5}L${x + 6} ${y + 5}L${x + 20} ${y - 5}L${x + 34} ${y + 5}`, 3.2, gold);
  line(c, `M${x - 30} ${y + 8}L${x - 16} ${y - 2}L${x - 2} ${y + 8}L${x + 12} ${y - 2}L${x + 26} ${y + 8}`, 2.2, '#ff9a21');
}

function napkin(c: Pen, time: number, reduced: boolean): void {
  const p = cycle(reduced, time, 2.4, 0.62);
  const attach = smooth(clamp01((p - 0.18) / 0.42));
  const x = 42 + attach * 126;
  const y = 24 + attach * 58;
  const rotate = -0.55 + attach * 0.62;

  paint(c, 'M84 64Q84 40 136 40Q184 40 184 64L184 120Q136 136 84 120Z', mint, 4);
  paint(c, 'M84 96Q136 80 184 96L184 120Q136 136 84 120Z', '#2cbaa3', 3);
  line(c, 'M112 56Q118 47 132 48M156 48Q170 47 176 56', 3, paper);
  oval(c, 120, 66, 4, 5, ink);
  oval(c, 148, 66, 4, 5, ink);

  c.save();
  c.translate(x, y);
  c.rotate(rotate);
  paint(c, 'M-13 -8Q0 -15 13 -8L11 22Q0 28-11 22Z', paper, 2.8);
  line(c, 'M-11 0Q0 -5 11 0', 1.8, ink);
  line(c, 'M0 2V12M-6 17H6', 1.5, ink);
  paint(c, 'M-4-7H4V0H-4Z', gold, 1.3);
  c.restore();
  line(c, 'M108 54Q124 44 136 50M160 50Q172 44 184 56', 2, ink);
}

function launcher(c: Pen, time: number, reduced: boolean): void {
  const p = cycle(reduced, time, 2.4, 0.5);
  const rock = reduced ? 0 : Math.sin(p * Math.PI * 2) * 0.06;
  const flight = smooth(clamp01((p - 0.12) / 0.7));
  const startX = 74;
  const startY = 96;
  const endX = 224;
  const endY = 40;

  c.save();
  c.translate(54, 110);
  c.rotate(rock);
  paint(c, 'M-50-8H50L57 0H-57Z', wood, 3.5);
  paint(c, 'M-42 0H-32V20H-42Z', woodEdge, 2.5);
  paint(c, 'M32 0H42V20H32Z', woodEdge, 2.5);
  line(c, 'M-50-8H50', 3, '#5a3418');
  c.restore();

  line(c, `M${startX} ${startY}Q150 ${endY - 68} ${endX} ${endY}`, 2, '#c1ff45');
  if (!reduced) line(c, 'M24 96L38 92M28 106L42 102', 2, ink);

  const x = startX + (endX - startX) * flight;
  const y = startY + (endY - startY) * flight - Math.sin(flight * Math.PI) * 52;
  c.save();
  c.translate(x, y);
  c.rotate(-0.35 + flight * 0.65);
  paint(c, 'M-13-10Q0-18 13-10Q19 0 13 10Q0 18-13 10Q-19 0-13-10Z', '#8a5a2b', 3);
  paint(c, 'M-7-4Q0-7 7-4Q8 2 2 4', paper, 1.6);
  c.restore();
}

function brokenPencil(c: Pen, time: number, reduced: boolean): void {
  const p = cycle(reduced, time, 2, 0.62);
  const amount = smooth(clamp01(p * 1.25));
  const split = 1 + amount * 20;
  const drop = amount * 5;

  c.save();
  c.translate(-split, drop * 0.2);
  paint(c, 'M52 64H138L144 66L140 76H52Z', '#f4c74a', 2.6);
  line(c, 'M52 72H138', 1.4, '#b28020');
  paint(c, 'M138 64L145 69L140 76L143 78L136 80L133 76Z', woodEdge, 1.6);
  c.restore();

  c.save();
  c.translate(split, -drop);
  paint(c, 'M142 64H208L222 70L208 76H142Z', '#f4c74a', 2.6);
  line(c, 'M142 72H208', 1.4, '#b28020');
  paint(c, 'M142 64L135 69L140 76L137 78L144 80L147 76Z', woodEdge, 1.6);
  paint(c, 'M208 64L222 70L208 76Z', woodEdge, 1.6);
  c.restore();

  if (amount > 0.1) {
    c.save();
    c.globalAlpha = amount;
    line(c, 'M150 44L146 56M162 42L158 58M172 46L168 58', 3, red);
    c.restore();
  }
}

function rainbowDizzy(c: Pen, time: number, reduced: boolean): void {
  const p = cycle(reduced, time, 3, 0.5);
  const centerX = 140;
  const centerY = 82;

  paint(c, `M${centerX - 52} ${centerY - 24}Q${centerX - 52} ${centerY - 52} ${centerX} ${centerY - 52}Q${centerX + 52} ${centerY - 52} ${centerX + 52} ${centerY - 24}Q${centerX + 52} ${centerY + 12} ${centerX} ${centerY + 12}Q${centerX - 52} ${centerY + 12} ${centerX - 52} ${centerY - 24}Z`, mint, 4);
  paint(c, `M${centerX - 22} ${centerY - 18}Q${centerX} ${centerY - 33} ${centerX + 22} ${centerY - 18}Q${centerX} ${centerY + 3} ${centerX - 22} ${centerY - 18}Z`, mouthInk, 3);
  paint(c, `M${centerX - 8} ${centerY - 8}Q${centerX} ${centerY - 1} ${centerX + 8} ${centerY - 8}`, paper, 1.8);
  line(c, `M${centerX - 32} ${centerY - 35}Q${centerX - 24} ${centerY - 42} ${centerX - 16} ${centerY - 35}M${centerX + 16} ${centerY - 35}Q${centerX + 24} ${centerY - 42} ${centerX + 32} ${centerY - 35}`, 3, ink);

  const bands: readonly [string, string, string, string] = [red, gold, mint, violet];
  bands.forEach((color, index) => {
    c.beginPath();
    c.arc(centerX, centerY, 45 + index * 7, Math.PI, 0);
    c.lineWidth = 6;
    c.strokeStyle = color;
    c.stroke();
  });

  const orbit = reduced ? 0.45 : p * Math.PI * 2;
  for (let index = 0; index < 3; index += 1) {
    const angle = orbit + index * Math.PI * 2 / 3;
    star(c, centerX + Math.cos(angle) * 68, centerY + Math.sin(angle) * 52, 8, gold);
  }
}

function portionsCompare(c: Pen, time: number, reduced: boolean): void {
  const pulse = reduced ? 0 : 0.28 + 0.12 * Math.sin(time * 3);
  monster(c, 78, 92, 0.45, 0);
  monster(c, 202, 92, 1.35, pulse);
  pellet(c, 62, 40, 8);
  pellet(c, 188, 34, 17);
  fullnessBar(c, 48, 128, 62, 0.18);
  fullnessBar(c, 172, 128, 82, 0.96);
}

function puckerTears(c: Pen, time: number, reduced: boolean): void {
  const wave = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(time * 1.4);
  const tearY = 55 + wave * 27;
  monster(c, 140, 88, 0.55, 0, 'pucker');
  oval(c, 108, 72, 6, 3, '#ff8975');
  oval(c, 172, 72, 6, 3, '#ff8975');
  for (const x of [112, 168]) {
    line(c, `M${x} 49L${x - 8} 70`, 3, sky);
    paint(c, `M${x - 8} ${tearY - 6}Q${x - 4} ${tearY + 5} ${x - 8} ${tearY + 10}Q${x - 12} ${tearY + 5} ${x - 8} ${tearY - 6}Z`, sky, 1.6);
  }
}

function mushroomDelay(c: Pen, time: number, reduced: boolean): void {
  const p = cycle(reduced, time, 2.8, 0.42);
  const centerX = 140;
  const centerY = 74;
  const filled = Math.min(3, Math.floor(p * 4));

  paint(c, 'M118 10Q118 0 140 0Q162 0 162 10L162 32Q140 40 118 32Z', '#8a5a2b', 3);
  line(c, 'M128 46L124 54M152 46L156 54', 2, ink);
  paint(c, `M${centerX - 52} ${centerY + 2}Q${centerX - 52} ${centerY - 36} ${centerX} ${centerY - 36}Q${centerX + 52} ${centerY - 36} ${centerX + 52} ${centerY + 2}Q${centerX + 24} ${centerY + 14} ${centerX} ${centerY + 12}Q${centerX - 24} ${centerY + 14} ${centerX - 52} ${centerY + 2}Z`, '#c47a3b', 3.2);
  paint(c, `M${centerX - 18} ${centerY - 4}H${centerX + 18}Q${centerX + 24} ${centerY - 4} ${centerX + 24} ${centerY + 4}V${centerY + 34}Q${centerX + 24} ${centerY + 42} ${centerX + 16} ${centerY + 42}H${centerX - 16}Q${centerX - 24} ${centerY + 42} ${centerX - 24} ${centerY + 34}V${centerY + 4}Q${centerX - 24} ${centerY - 4} ${centerX - 18} ${centerY - 4}Z`, paper, 2.8);
  oval(c, centerX, centerY - 14, 4, 5, ink);

  for (let index = 0; index < 3; index += 1) {
    const x = centerX - 24 + index * 24;
    const ready = index < filled;
    oval(c, x, 25, 8, 6, ready ? ink : paper, ready ? 0 : 2.2);
  }
  const angle = reduced ? -0.9 : -Math.PI / 2 + p * Math.PI * 2;
  line(c, `M${centerX} ${centerY - 14}L${centerX + Math.cos(angle) * 13} ${centerY - 14 + Math.sin(angle) * 13}`, 2, ink);
}

function bossPattern(c: Pen, time: number, reduced: boolean): void {
  const blend = reduced ? 0.55 : (Math.sin(time * Math.PI * 2 / 3.2) + 1) / 2;
  monster(c, 140, 88, 0.65, 0);

  oval(c, 46, 36, 19, 13, paper, 3);
  oval(c, 46, 36, 11, 7, gold, 2);
  line(c, 'M208 29L218 38L208 46L218 52', 3, gold);

  c.save();
  c.globalAlpha = 1 - blend;
  calmPattern(c, 140, 95);
  c.restore();
  c.save();
  c.globalAlpha = blend;
  rushPattern(c, 140, 95);
  c.restore();
}

const draws: Readonly<Record<string, (c: Pen, time: number, reduced: boolean) => void>> = {
  '01': napkin,
  '02': launcher,
  '03': brokenPencil,
  '05': rainbowDizzy,
  '06': portionsCompare,
  '09': puckerTears,
  '10': mushroomDelay,
  '15': bossPattern,
};

/** 在 280 × 150 的开场小画布上绘制指定关卡的循环动画。 */
export function drawLevelIntro(c: Pen, id: string, time: number, reduced: boolean): void {
  frame(c);
  draws[id]?.(c, time, reduced);
}
