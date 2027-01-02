import { PARAMETERS, type Game } from '../game';
import { reducedMotion } from './impact';
import { both, contour, gold, ink, line, mint, oval, paint, paper, type Pen } from './ink';
import { drawLevelBody, drawLevelMonster, levelBodyWidth } from './levels/monster';
import { drawBossPattern, drawNapkin, drawStun, drawTears } from './performance/gags';
import { performanceState, type LevelLook } from './performance/state';

const shade = '#2cbaa3';
const deep = '#187e80';
const light = '#ddffeb';

function limbs(c: Pen, walk: number): void {
  both(c, side => {
    c.save();
    c.translate(0, side * walk * 2);
    paint(c, 'M41 73Q70 57 82 80Q88 89 72 89H50Q39 89 41 73Z', shade, 4);
    line(c, 'M67 88L65 83M74 88L71 83', 2.5);
    c.restore();
    c.save();
    c.translate(0, 29 - side * walk * 5);
    paint(c, 'M78 14Q96 26 111 12C135 11 117 61 85 51Z', shade, 4);
    paint(c, 'M99 24Q128 1 116 31Q110 40 95 39Z', mint);
    line(c, 'M110 19L115 24M103 24L108 29', 2.5);
    c.restore();
    paint(c, 'M70 29Q96 30 110 8Q119 48 81 54Z', '#ef9031', 4.5);
    paint(c, 'M80 31Q98 30 108 15Q107 38 85 43Z', gold);
    line(c, 'M92 27L99 34M101 21L107 26', 2.5);
    line(c, 'M94 30L99 27', 3, paper);
  });
}

function body(c: Pen, fullness: number, stage = 0, look: LevelLook = 'plain', thickReward = false): void {
  const shape = `M-15 2.5H15C42 2.5 45 16 70 16C108 16 121 83 42 87Q0 92-42 87
    C-121 83-108 16-70 16C-45 16-42 2.5-15 2.5Z`;
  c.save();
  c.scale(levelBodyWidth(look), 1);
  paint(c, shape, mint);
  c.save();
  c.clip(contour(shape));
  paint(c, 'M-109 13Q-84 73 0 68Q78 75 110 13V100H-110Z', shade);
  paint(c, 'M-100 49Q0 109 100 49V100H-100Z', deep);
  oval(c, 0, 76, 49 + fullness * 20, 13 + fullness * 9, '#bdf7be');
  both(c, () => {
    oval(c, 86, 57, 4, 5, shade);
    oval(c, 79, 73, 3, 3, deep);
    line(c, 'M91 53L92 48', 3, light);
  });
  if (stage >= 1) line(c, 'M-28 75Q0 61 28 75', 2, '#fff9d8b0');
  if (stage >= 2) line(c, 'M-36 73Q0 55 36 73', 2, '#fff9d8b0');
  if (stage >= 3) line(c, 'M-42 71Q0 49 42 71', 2, '#fff9d8b0');
  if (stage >= 4) line(c, 'M-47 69Q0 43 47 69', 2, '#fff9d8b0');
  drawLevelBody(c, look, thickReward);
  c.restore();
  line(c, shape, 5);
  c.restore();
}

function eyes(c: Pen, hungry: boolean, squint: boolean): void {
  both(c, side => {
    if (squint) {
      line(c, 'M86 23L62 39L86 46M89 31L78 36', 5);
    } else if (hungry) {
      oval(c, 74, 35, 19, 22, '#fffdf1', 4);
      oval(c, 71, 32, 13, 16, ink);
      oval(c, 73, 40, 8, 5, '#455162');
      c.save();
      c.translate(70 + 2 * side, 28);
      paint(c, 'M0-10Q1-2 9 0Q2 1 0 10Q-1 2-9 0Q-2-2 0-10Z', '#fff');
      oval(c, 6, 11, 2.7, 2.7, '#fff');
      c.restore();
    } else {
      line(c, 'M58 40Q70 19 86 37M85 37L90 33', 5);
    }
    oval(c, 66, 63, 14, 6, '#ff8975');
    line(c, 'M58 64L62 60M66 66L70 61M74 65L76 62', 2.5, '#be4551');
  });
}

function open(c: Pen, time: number, rush: number, snap: number): void {
  c.save();
  c.scale(1 + rush * 0.12, 1 + 0.045 * Math.sin(time * 5) + rush * 0.14 - snap * 0.32);
  // 5px 描边的外缘正好落在局部 y=0，张合只改变下颌位置。
  const jaw = 'M-15 2.5H15Q48 2.5 52 17C58 50 31 68 0 68C-34 68-58 45-52 17Q-48 2.5-15 2.5Z';
  paint(c, jaw, '#451934', 5);
  c.save();
  c.clip(contour(jaw));
  oval(c, 0, 22, 34, 20, ink);
  paint(c, 'M-49 57Q-36 25 0 44Q31 26 49 58L27 75H-33Z', '#fa5266', 3);
  paint(c, 'M-33 48Q-16 37 0 47Q19 37 35 48Q4 44 0 57Q-6 44-33 48', '#ff9281');
  line(c, 'M-22 49L-16 48', 4, paper);
  both(c, () => {
    paint(c, 'M14-3Q21 39 36 2ZM32 61L39 42Q42 39 49 55Z', paper, 3);
    if (rush > 0) {
      c.globalAlpha *= rush;
      paint(c, 'M0 1L8 16L16 1ZM8 70L21 45L32 64Z', paper, 3);
    }
  });
  c.restore();
  line(c, jaw, 5);
  // 嘴角挂着的一滴口水，避开正中的接食点。
  c.globalAlpha *= 1 - rush;
  c.translate(-43, 48);
  c.scale(1, 1 + 0.14 * Math.sin(time * 4));
  paint(c, 'M0-5Q11 1 5 16C4 27-9 24-5 14Q-2 7-5 1Z', '#87eeff', 2.5);
  line(c, 'M0 13L0 16', 2, '#fff');
  c.restore();
}

function eat(c: Pen, chew: number, swallow: number, pucker: boolean): void {
  both(c, side => {
    c.translate(chew * side * 4, 0);
    paint(c, 'M26 18C53 10 65 60 35 58Q17 52 26 18Z', mint);
    line(c, 'M30 16Q18 21 32 30M51 39Q53 52 40 55', 3.5);
    line(c, 'M36 22L41 24', 4, light);
    if (swallow === 0) line(c, 'M119 26L126 35L120 43M127 24L132 30', 3);
  });
  if (pucker) {
    line(c, 'M-20 10Q-8 4 0 11Q8 4 20 10', 5);
    line(c, 'M-12 17Q0 21 12 17', 3);
  } else if (swallow > 0) {
    oval(c, 0, 7, 10, 7, ink);
    const y = 24 + 44 * swallow;
    oval(c, 0, y, 22, 17, shade);
    oval(c, 0, y - 4, 22, 16, mint);
    oval(c, -7, y - 10, 6, 2, light);
  } else {
    line(c, 'M-27 12Q-24 2.5-14 2.5H14Q24 2.5 27 12', 5);
    c.translate(chew * 4, chew * 2);
    line(c, 'M-24 11Q-7 6 0 14Q9 6 24 11', 4);
    line(c, 'M-7 22Q0 26 7 22', 2.5);
  }
}

/** 怪物吃撑定格：保留原本的角、四肢与肚皮，嘴仍是轮廓最高点。 */
export function stuffed(c: Pen): void {
  limbs(c, 0);
  body(c, 1);
  both(c, () => {
    oval(c, 70, 38, 23, 22, paper, 4);
    line(c, 'M60 28L80 48M80 28L60 48', 7);
    oval(c, 65, 66, 12, 4, '#ff8975');
  });
  paint(c, 'M-37 16Q-26 0 0 3Q26 0 37 16Q33 41 0 39Q-32 40-37 16Z', '#451934', 5);
  paint(c, 'M-24 8L-11 6L-16 20ZM24 8L11 6L16 20Z', paper, 2);
  paint(c, 'M-16 32Q0 19 18 31C35 47 28 72 8 68Q-3 66 0 48Q1 35-16 32Z', '#ff526e', 4);
  line(c, 'M7 32Q17 40 14 51', 3, '#ad344e');
  line(c, 'M8 60L12 61', 3, paper);
}

function biteLines(c: Pen, strength: number): void {
  both(c, () => {
    c.globalAlpha *= strength;
    paint(c, 'M53 19L91 0L87 14L150 6L115 34L159 42L95 68Z', gold, 4);
    paint(c, 'M80 22L129 13L101 31L137 40L99 44Z', paper);
    paint(c, 'M96 54L112 153L84 66ZM63 72L66 186L49 76Z', ink);
    line(c, 'M99 76L107 123M59 95L63 149', 3, gold);
  });
}

export function monster(c: Pen, g: Game, t: number, mouthY: number, endSeconds = 0): void {
  const perf = performanceState(g);
  const lost = g.phase === 'lost';
  const still = reducedMotion();
  const time = still ? 0 : t;
  // 同一步可能已经接食转为咀嚼，但只要失败，仍从张嘴姿态扑咬。
  const hungry = lost || g.mouth === 'open';
  const chew = !lost && g.mouth === 'chew' ? Math.sin(time * 15) : 0;
  const swallow = !lost && g.mouth === 'swallow' ? 1 - g.mouthRemaining / PARAMETERS.swallowDuration : 0;
  const squash = 0.025 * chew + 0.08 * Math.sin(swallow * Math.PI);
  const fullness = g.fullness / 100;
  const elapsed = Number.isFinite(endSeconds) ? Math.max(0, Math.min(0.55, endSeconds)) : 0;
  const attack = lost ? elapsed : 0;
  const rush = lost && still ? 1 : 1 - (1 - Math.min(1, attack / 0.16)) ** 2;
  const snap = lost && still ? 1 : Math.min(1, Math.max(0, (attack - 0.16) / 0.08));
  const walk = hungry ? Math.sin(time * 6) * (1 - rush) : 0;
  const lift = still ? 0 : rush * 52;
  c.save();
  c.translate(171, mouthY - lift);
  if (rush > 0 && !still) biteLines(c, rush * Math.min(1, (0.55 - elapsed) / 0.24));
  // 开局嘴下只有 96px：脚底含描边和迈步最多 93px，纵向拉伸不超过 1.025。
  c.scale(1 + fullness * 0.1 + squash + rush * 0.06 + snap * 0.18,
    1 - squash + walk * 0.023 + rush * 0.22 - snap * 0.32);
  limbs(c, walk);
  body(c, fullness, perf.bodyStage, perf.levelLook, perf.thickReward);
  if (perf.bossPattern !== 'none') drawBossPattern(c, perf.bossPattern);
  eyes(c, hungry, snap > 0 || (!hungry && g.feedback === 'miss'));
  if (hungry) open(c, time, rush, snap);
  else eat(c, chew, swallow, !lost && g.mouth === 'pucker');
  drawLevelMonster(c, perf, time, !lost && g.mouth === 'pucker');
  if (perf.stunMarkers) drawStun(c);
  if (perf.tears) drawTears(c);
  if (perf.napkin) drawNapkin(c);
  if (!lost && perf.monster === 'rushing') {
    both(c, () => paint(c, 'M34 4L52-6M36 26L60 16', gold, 2.2));
  }
  c.restore();
}
