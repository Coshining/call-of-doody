import { PARAMETERS, type Game } from '../game';
import { city } from './city';
import { both, contour, line, oval, paint, red, type Pen } from './ink';
import { monster } from './monster';
import { fieldY, lane, portions } from './portions';
import { radio } from './radio';

function outlet(c: Pen, g: Game, time: number): void {
  const strain = g.pressure / PARAMETERS.maxPressure;
  const shake = g.forced ? Math.sin(time * 60) * 4 : g.held && strain > 0.65 ? Math.sin(time * 24) * strain * 2 : 0;
  c.save();
  c.translate(171 + shake, fieldY(0));
  c.scale(1 + g.effort * 0.045, 1 - g.effort * 0.07);
  c.rotate(g.forced ? Math.sin(time * 47) * 0.035 : 0);
  c.translate(0, -53);
  paint(c, 'M-87-12L-69 2L-60 40L-78 49L-94 28ZM87-12L69 2L60 40L78 49L94 28Z', '#486554', 4);
  paint(c, 'M-71-9Q-63 5-44 0L-23-5L0 1L23-5L44 0Q64 4 71-9L78 12Q57 23 36 18L0 13L-36 18Q-59 23-78 12Z', '#566f54', 4);
  line(c, 'M-63 4Q-48 12-34 8M63 4Q48 12 34 8', 3, '#a4ae70');
  paint(c, 'M-82 27Q-86 6-58 1Q-26-4 0 7Q27-4 58 1Q85 6 82 27L68 47Q39 56 0 51Q-40 56-68 47Z', '#de795b', 5);
  paint(c, 'M-60 15Q-38 3-16 18L0 20L16 18Q40 3 60 15L56 38Q31 48 0 41Q-33 48-56 38Z', '#f4966d');
  paint(c, 'M-57 23Q-34 9-13 24M57 23Q34 9 13 24', '#bd5550');
  line(c, 'M-5 24L0 29L5 24', 2.6, '#a94649');
  oval(c, -45, 29, 2, 1.5, '#ffd093');
  oval(c, 45, 29, 2, 1.5, '#ffd093');
  c.restore();
  if (g.pressure >= PARAMETERS.clampThreshold || g.forced) {
    c.save();
    c.translate(171, 158);
    both(c, side => {
      c.translate(side * Math.sin(time * 19) * 2, 0);
      const arrow = new Path2D();
      arrow.moveTo(106, -7);
      arrow.lineTo(115, 0);
      arrow.lineTo(106, 7);
      line(c, arrow, g.forced ? 3 : 2, g.forced ? red : '#bd6750');
      if (strain >= 0.9 || g.forced) {
        const alarm = new Path2D();
        alarm.moveTo(117, -9);
        alarm.lineTo(126, 0);
        alarm.lineTo(117, 9);
        line(c, alarm, 3, red);
      }
    });
    c.restore();
  }
}

function tactical(c: Pen, g: Game): void {
  c.fillStyle = '#282537';
  c.fillRect(0, 432, 342, 48);
  line(c, 'M12 432H330', 2, '#62566a');

  let left = '等待投喂窗口';
  let leftColor = '#fff8dd';
  if (g.phase === 'won') { left = '任务成功'; leftColor = '#77efd0'; }
  else if (g.phase === 'lost') { left = '设施遇袭'; leftColor = '#ff6655'; }
  else if (g.feedback === 'hit') { left = '成功接食'; leftColor = '#77efd0'; }
  else if (g.feedback === 'miss') { left = '未能接住'; leftColor = '#ff6655'; }
  else if (g.mouth === 'chew') { left = '怪物咀嚼中'; leftColor = '#ffd450'; }
  else if (g.mouth === 'swallow') { left = '吞咽中'; leftColor = '#ffd450'; }
  else if (g.distance <= 0.12) { left = '嘴已贴近出口'; leftColor = '#ff6655'; }
  else if (g.mouth === 'open') { left = '张嘴 · 可接食'; leftColor = '#77efd0'; }

  let right = '出口开放';
  let rightColor = '#77efd0';
  if (g.forced) { right = '强制喷射'; rightColor = '#ff6655'; }
  else if (g.feedback === 'cut') { right = '产物已夹断'; rightColor = '#ffd450'; }
  else if (g.emissionRemaining > 0) { right = '正在排出'; rightColor = '#ffd450'; }
  else if (g.pressure >= PARAMETERS.maxPressure * 0.9) { right = '高压预警'; rightColor = '#ff6655'; }
  else if (g.held) { right = g.pressure >= PARAMETERS.clampThreshold ? '夹紧 · 自动增压' : '出口夹紧'; rightColor = '#ffd450'; }
  if (g.phase !== 'playing') right = g.phase === 'won' ? '目标已解除' : '本局结束';

  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.font = '900 15px "PingFang SC", "Microsoft YaHei", sans-serif';
  c.fillStyle = leftColor;
  c.fillText(left, 15, 457, 146);
  c.fillStyle = '#675c70';
  c.fillRect(169, 445, 2, 24);
  c.fillStyle = rightColor;
  c.textAlign = 'right';
  c.fillText(right, 327, 457, 147);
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
  city(c);
  radio(c, g, t);

  const mouthY = fieldY(Math.max(0, Math.min(1, g.distance)));
  c.save();
  c.clip(contour('M0 120H342V420H0Z'));
  outlet(c, g, t);
  if (mouthY < 205) {
    const offset = 205 - mouthY;
    c.save();
    if (g.phase === 'playing') lane(c, mouthY, t);
    c.translate(0, offset);
    monster(c, g, t, 205, endSeconds);
    if (g.phase === 'playing') portions(c, g, t, 205);
    c.restore();
  } else {
    if (g.phase === 'playing') lane(c, mouthY, t);
    monster(c, g, t, mouthY, endSeconds);
    if (g.phase === 'playing') portions(c, g, t, mouthY);
  }
  c.restore();
  tactical(c, g);

  c.restore();
}

export type { Game } from '../game';
