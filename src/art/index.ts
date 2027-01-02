import { nextRoundIsRush, PARAMETERS, type Game } from '../game';
import { city } from './city';
import { battlefieldInk, recoil, reducedMotion } from './impact';
import { contour, hazard, line, oval, paint, type Pen } from './ink';
import { drawLevelScene } from './levels/scene';
import { monster } from './monster';
import { knockoutAge, knockoutBody, knockoutMarks } from './knockout';
import { drawBrokenPencil } from './performance/gags';
import { performanceState } from './performance/state';
import { continuationMarker, fieldY, lane, portions } from './portions';
import { radio } from './radio';

export { impact, resetImpact } from './impact';

function outlet(c: Pen, g: Game): void {
  const effort = reducedMotion() ? 0 : g.effort;
  c.save();
  c.translate(171, fieldY(0));
  c.scale(1 + effort * 0.045, 1 - effort * 0.07);
  c.translate(0, -53);
  // 裤腰整片伸到警戒线背后，压缩时仍与出口共用锚点。
  paint(c, 'M-85-22H85L94 28L78 49L60 40H-60L-78 49L-94 28Z', '#486554', 4);
  paint(c, 'M-67-22H67L78 12Q57 23 36 18L0 13L-36 18Q-59 23-78 12Z', '#566f54', 4);
  line(c, 'M-63 4Q-48 12-34 8M63 4Q48 12 34 8', 3, '#a4ae70');
  paint(c, 'M-82 27Q-86 6-58 1Q-26-4 0 7Q27-4 58 1Q85 6 82 27L68 47Q39 56 0 51Q-40 56-68 47Z', '#de795b', 5);
  paint(c, 'M-60 15Q-38 3-16 18L0 20L16 18Q40 3 60 15L56 38Q31 48 0 41Q-33 48-56 38Z', '#f4966d');
  paint(c, 'M-57 23Q-34 9-13 24M57 23Q34 9 13 24', '#bd5550');
  line(c, 'M-5 24L0 29L5 24', 2.6, '#a94649');
  oval(c, -45, 29, 2, 1.5, '#ffd093');
  oval(c, 45, 29, 2, 1.5, '#ffd093');
  c.restore();
}

function tactical(c: Pen, g: Game): void {
  c.fillStyle = '#282537';
  c.fillRect(0, 432, 342, 48);
  line(c, 'M12 432H330', 2, '#62566a');

  let left = '等待投喂窗口';
  let leftColor = '#fff8dd';
  if (g.phase === 'won') { left = '任务成功'; leftColor = '#77efd0'; }
  else if (g.phase === 'lost') { left = '设施遇袭'; leftColor = '#ff6655'; }
  else if (g.handoffRemaining > 0) { left = '怪物已击败'; leftColor = '#ffd450'; }
  else if (g.feedback === 'hit') { left = '成功接食'; leftColor = '#77efd0'; }
  else if (g.feedback === 'miss') { left = '未能接住'; leftColor = '#ff6655'; }
  else if (g.mouth === 'pucker') { left = '抿嘴 · 暂不接食'; leftColor = '#ffd450'; }
  else if (g.level.stunRemaining > 0) { left = '张嘴 · 原地晕眩'; leftColor = '#ffd450'; }
  else if (g.mouth === 'chew') {
    left = g.levelId === '15' ? (nextRoundIsRush(g) ? '咀嚼中 · 下轮急爬' : '咀嚼中 · 下轮慢嚼') : '怪物咀嚼中';
    leftColor = '#ffd450';
  }
  else if (g.levelId === '15' && g.level.rushRemaining > 0 && g.mouth === 'open') {
    left = '急爬逼近'; leftColor = '#ff6655';
  }
  else if (g.mouth === 'swallow') { left = '吞咽中'; leftColor = '#ffd450'; }
  else if (g.distance <= 0.12) { left = '嘴已贴近出口'; leftColor = '#ff6655'; }
  else if (g.mouth === 'open') { left = '张嘴 · 可接食'; leftColor = '#77efd0'; }

  let right = '出口开放';
  let rightColor = '#77efd0';
  if (g.forced) { right = '强制喷射'; rightColor = '#ff6655'; }
  else if (g.feedback === 'cut') { right = '产物已夹断'; rightColor = '#ffd450'; }
  else if (g.pressure >= PARAMETERS.maxPressure * 0.9) { right = '高压预警'; rightColor = '#ff6655'; }
  else if (g.held) { right = g.pressure >= PARAMETERS.clampThreshold ? '夹紧 · 自动增压' : '出口夹紧'; rightColor = '#ffd450'; }
  else if (g.emissionRemaining > 0 || g.portions.some(p => p.tail === 'pellet' && p.contact === 'falling')) {
    right = '摩屎电码 · 发报中';
    rightColor = '#c1ff45';
  }
  if (g.phase !== 'playing') right = g.phase === 'won' ? '目标已解除' : '本局结束';

  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.font = '900 15px "PingFang SC", "Microsoft YaHei", sans-serif';
  c.fillStyle = leftColor;
  const width = g.mode === 'endless' ? 110 : 146;
  c.fillText(left, 15, 457, width);
  if (g.mode === 'single') {
    c.fillStyle = '#675c70';
    c.fillRect(169, 445, 2, 24);
  }
  c.fillStyle = rightColor;
  c.textAlign = 'right';
  c.fillText(right, 327, 457, width);
}

/** Draw one frame on a 342 x 480 logical canvas. `time` is animation time in seconds. */
export function draw(ctx: CanvasRenderingContext2D, g: Game, time: number, endSeconds = 0): void {
  const c: Pen = ctx;
  const t = Number.isFinite(time) ? time : 0;
  c.save();
  c.clearRect(0, 0, 342, 480);
  c.fillStyle = '#282537';
  c.fillRect(0, 0, 342, 480);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const age = knockoutAge(g, endSeconds);
  const perf = performanceState(g);
  const leaving = g.handoffRemaining > 0 || g.phase === 'won';
  const mouthY = fieldY(g.distance);
  c.save();
  c.clip(contour('M0 120H342V420H0Z'));
  recoil(c, g);
  if (perf.rotateVictory) {
    c.save();
    c.translate(171, 240);
    c.rotate(-0.12);
    c.translate(-171, -240);
    city(c);
    c.restore();
  } else {
    city(c);
  }
  battlefieldInk(c, g);
  outlet(c, g);
  drawLevelScene(c, t, perf);
  if (g.phase === 'playing' && !leaving) lane(c, mouthY, t, perf.speedBoost);
  if (perf.continuationPending) continuationMarker(c, g);
  if (leaving && age !== null) knockoutBody(c, mouthY, age);
  else monster(c, g, t, mouthY, endSeconds);
  if (g.phase === 'playing') portions(c, g, t, leaving ? fieldY(1) : mouthY);
  if (age !== null) knockoutMarks(c, age);
  c.restore();
  hazard(c, 420);
  radio(c, g, t);
  if (perf.pencilBroken) drawBrokenPencil(c);
  tactical(c, g);

  c.restore();
}

export type { Game } from '../game';
