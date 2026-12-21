import { PARAMETERS, type Game } from '../game';
import { both, contour, dots, gold, hazard, ink, label, line, mint, oval, paint, paper, red, type Pen } from './ink';

function helmet(c: Pen): void {
  paint(c, 'M-63-18Q-61-65-5-67Q59-70 64-19Z', '#3c7162', 4);
  paint(c, 'M-59-26Q-49-67 4-64L-18-52L-15-41L-35-42L-43-27Z', '#9fa957');
  paint(c, 'M20-62L38-54L32-45L54-42L61-24L27-28L18-38Z', '#244248');
  line(c, 'M-50-39Q-44-48-34-51M-55-32L-54-33', 4, '#e7e78f');
  paint(c, 'M-17-61L16-61L19-34L1-27L-18-33Z', '#27404a', 2.5);
  line(c, 'M-10-52L0-47L10-52M-10-43L0-38L10-43', 4, gold);
  paint(c, 'M-67-28Q-11-34 66-29L69-17L47-18L5-15L-42-17L-68-15Z', '#7dad7e', 4);
  paint(c, 'M-64-25L-19-28L-35-21L-64-19ZM22-27L64-26L66-20L43-21Z', '#bcdb8c');
  line(c, 'M-38-23L-41-20M31-25L27-21M39-25L35-21', 1.8);
  both(c, () => {
    paint(c, 'M53-22L67-21L72-8L69 14L60 23L51 21L48-11Z', '#3a5056', 4);
    paint(c, 'M55-17H62L67-5L64 9L55 12Z', '#76938a', 2.4);
    line(c, 'M58-10L60-3M57 4L60 3', 2);
  });
  line(c, 'M63 14Q67 44 34 39', 5);
  paint(c, 'M26 34L40 33L44 39L40 45H25Q20 38 26 34Z', '#456269', 3.5);
  line(c, 'M29 37H36', 2, '#c0d691');
}

function sweat(c: Pen, x: number, y: number, tilt: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  paint(c, 'M0-12C-20 15 18 14 0-12Z', '#70e9fe', 2.6);
  line(c, 'M-2 0L-2 2', 2, '#fff');
  c.restore();
}

function soldier(c: Pen, g: Game, t: number, alarm: boolean): void {
  const panic = g.forced || g.phase === 'lost';
  const relax = !panic && (g.phase === 'won' || g.relief > 0.18 && !g.held);
  const strain = !relax && (g.effort > 0.25 || g.pressure > 28);
  const shake = alarm ? 1 + 2 * g.pressure / PARAMETERS.maxPressure : 0;
  const kick = g.effort ** 6;
  c.save();
  c.translate(100 + shake * Math.sin(66 * t), 62 + kick * 5 + shake * Math.cos(51 * t));
  c.rotate(panic ? -0.09 : relax ? 0.055 : -0.035);
  c.scale(1.04 + 0.06 * kick, 1 - 0.08 * kick);
  paint(c, 'M-94 70L-84 47L-39 25H41L84 47L96 72Z', '#587863', 5);
  both(c, () => {
    paint(c, 'M32 22L67 45L53 64L20 58Z', '#36434a', 3);
    line(c, 'M61 49L54 57M71 52L67 57', 3, '#adc483');
  });
  paint(c, 'M-57-26L54-25L53 16L45 36L24 54L-23 54L-48 38L-55 16Z', alarm ? '#f65549' : '#dc694e', 4.5);
  paint(c, 'M-49-20H49V10L36 33L19 49H-18L-40 32L-49 10Z', alarm ? '#ff8261' : strain ? '#ff9a67' : '#ffb578');
  paint(c, 'M-47-17L-30 4L-3 15L13 8L43 1L48-18Z', '#b94742');
  paint(c, 'M-32 31L-16 17L0 21L19 18L34 31L19 49H-17Z', '#ffd29a');
  both(c, side => {
    paint(c, 'M30 14L49 8L46 15L33 18ZM36 20L45 18L41 24L35 25Z', '#384844');
    line(c, 'M29 31L27 34M34 29L32 32M19 44L17 46', 1.7);
    if (relax) {
      line(c, 'M10 1Q27 16 42-1M15-8L37-11', 4.5);
    } else if (panic) {
      oval(c, 25, -1, 21, 21, paper, 4);
      oval(c, 20, -1, 3.5, 5, ink);
    } else {
      paint(c, 'M4-5L46-14Q47 15 24 13Q5 13 4-5Z', '#fffef3', 3.6);
      oval(c, strain ? 18 : 20, 3, strain ? 3 : 5, 6, ink);
      oval(c, 19, 1, 1.3, 1.5, '#fff');
      line(c, strain ? 'M3 0L46-14' : 'M5-5L45-13', 7.5);
      line(c, 'M9 10L15 14M37 9L42 5', 1.8);
    }
    if (alarm) sweat(c, 76, -18 + side * 5 + 6 * Math.sin(18 * t), -0.6);
  });
  line(c, 'M-1 8L-6 15L4 16', 3);
  if (panic) {
    oval(c, 0, 34, 20, 14, ink, 2);
    oval(c, 0, 40, 13, 5, red);
  } else if (relax) {
    paint(c, 'M-19 25Q-1 32 19 24Q4 54-19 25Z', '#8e3241', 3);
    line(c, 'M-6 34L6 34', 3, '#ff857d');
  } else if (strain) {
    paint(c, 'M-25 39Q-19 19-1 23Q19 18 24 39Q4 33-25 39Z', paper, 3.6);
    line(c, 'M-20 32Q1 28 20 31M-12 26V36M-3 24V35M7 24V35M15 26V36', 1.5);
  } else {
    line(c, 'M-20 32Q-2 26 20 30M-18 29L-22 34', 4.2);
    line(c, 'M-5 38L4 37', 2.2);
  }
  helmet(c);
  sweat(c, -46, 19 + 4 * Math.sin(t * 3), 0.1);
  if (strain) sweat(c, 46, 17 + 6 * Math.cos(t * 6), -0.2);
  if (alarm) line(c, 'M-42-53L-33-46L-40-39M-26-54L-29-48L-21-46M-31-40L-28-35', 3, red);
  c.restore();
}

function gauge(c: Pen, g: Game, t: number, alarm: boolean): void {
  const ratio = g.pressure / PARAMETERS.maxPressure;
  const rising = !g.forced && g.held && g.pressure >= PARAMETERS.clampThreshold;
  const color = alarm ? '#ff6954' : gold;
  const status = g.forced ? '失控喷射' : rising ? (ratio >= 0.9 ? '即将失控' : '自动增压') : '前线连线';
  oval(c, 221, 21, 7, 7, alarm ? red : '#67323c');
  oval(c, 221, 21, 4, 4, alarm ? paper : red);
  label(c, status, 264, 22, 14, alarm ? color : paper);
  label(c, '肠压', 224, 50, 16, color);
  if (rising) {
    c.save();
    c.translate(250, 49 - Math.sin(t * 12) * 2);
    line(c, 'M-5 5L0 0L5 5M-5-2L0-7L5-2', 3, color);
    c.restore();
  } else if (g.held) label(c, '已夹紧', 295, 50, 14, mint);
  else if (g.forced) label(c, '锁定中', 295, 50, 14, color);
  else line(c, 'M251 50H268L272 44L277 55L282 40L287 50H326', 2, '#685f70');

  c.fillStyle = alarm ? color : paper;
  c.font = 'italic 900 43px Impact, "Arial Black", sans-serif';
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  const value = String(Math.floor(ratio * 100));
  const width = Math.min(87, c.measureText(value).width);
  c.fillText(value, 201, 95, 87);
  c.font = 'italic 900 24px Arial, sans-serif';
  c.fillText('%', 206 + width, 94);
  c.save();
  c.translate(200, 102);
  c.transform(1, 0, -0.26, 1, 0, 0);
  for (let i = 0; i < 12; i++) {
    c.fillStyle = '#514b60';
    c.fillRect(i * 11, 0, 9, 9);
    c.fillStyle = color;
    c.fillRect(i * 11, 0, 9 * Math.max(0, Math.min(1, ratio * 12 - i)), 9);
  }
  c.restore();
}

export function radio(c: Pen, g: Game, time: number): void {
  const alarm = g.forced || g.pressure >= PARAMETERS.clampThreshold;
  c.fillStyle = ink;
  c.fillRect(0, 0, 342, 120);
  c.save();
  const frame = 'M6 6H206L181 115H6Z';
  c.clip(contour(frame));
  paint(c, frame, alarm ? '#c72d41' : red);
  paint(c, 'M0 5L79 48L0 30ZM0 55L43 63L0 77ZM0 111L88 67L25 118ZM212 4L125 62L208 33ZM210 109L140 69L205 81Z', '#ffb836');
  dots(c, frame, '#9128346e');
  soldier(c, g, time, alarm);
  line(c, 'M13 25V13H26M13 94V108H26M175 108H163M175 108L178 96M186 13H197L194 25', 2.4, paper);
  c.restore();
  gauge(c, g, time, alarm);
  c.fillStyle = ink;
  c.fillRect(304, 0, 38, 40);
  hazard(c, 118);
}
