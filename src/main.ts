import { draw, impact, resetImpact } from './art';
import {
  act, createGame, getLevel, step, summarize, type Action, type Mode,
} from './game';
import { createRecordSession } from './records/session';
import { playAudio, stopAudio, unlockAudio } from './ui/audio';
import { bindControls } from './ui/controls';
import { pulse, stopHaptics } from './ui/haptics';
import { createLevelEntry } from './ui/level';
import { renderReport } from './ui/report/presenter';
import { createRhythmView } from './ui/rhythm';
import { Volume2, VolumeX, createElement } from 'lucide';

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas')!;
const context = canvas.getContext('2d')!;
const logicalWidth = canvas.width;
const logicalHeight = canvas.height;
const push = document.querySelector<HTMLButtonElement>('#push')!;
const hold = document.querySelector<HTMLButtonElement>('#hold')!;
const mute = document.querySelector<HTMLButtonElement>('#mute')!;
const fullness = document.querySelector<HTMLDivElement>('#fullness')!;
const fill = document.querySelector<HTMLDivElement>('#fill')!;
const percent = document.querySelector<HTMLElement>('#percent')!;
const status = document.querySelector<HTMLElement>('#status')!;
const report = document.querySelector<HTMLElement>('#report')!;
const resultTitle = document.querySelector<HTMLElement>('#outcome')!;
const retry = document.querySelector<HTMLButtonElement>('#retry')!;
const personalBest = document.querySelector<HTMLElement>('#personal-best')!;
const share = document.querySelector<HTMLButtonElement>('#share-report')!;
const score = document.querySelector<HTMLElement>('#score')!;
const fed = document.querySelector<HTMLElement>('#fed')!;
const target = document.querySelector<HTMLElement>('#target')!;
const rhythmToggle = document.querySelector<HTMLButtonElement>('#rhythm-toggle')!;
const beat = document.querySelector<HTMLSpanElement>('#beat')!;

const params = new URLSearchParams(location.search);
const level = (() => {
  const id = params.get('level');
  return id ? getLevel(id) : undefined;
})();
const mode: Mode = level ? 'single' : params.get('mode') === 'single' ? 'single' : 'endless';
let game = createGame(mode, level?.id);
const rhythm = createRhythmView(rhythmToggle, beat, Boolean(level));
if (mode === 'endless') {
  document.title = '屎命召唤 · 人类最后的防线';
  text('#dispatch-title', '人类最后的防线');
  score.hidden = false;
} else if (level) {
  document.title = `屎命召唤 · ${level.name}`;
  text('#dispatch-title', `第 ${level.id} 关 · ${level.name}`);
  const note = document.querySelector<HTMLElement>('#level-note')!;
  note.textContent = level.description;
  note.hidden = false;
}
let muted = false;
let previousTime: number | undefined;
let accumulator = 0;
let announced = '';
let wasForced = false;
let terminalElapsed = 0;
const fixedStep = 1 / 120;
const terminalHold = 0.55;
const records = createRecordSession();
const levelEntryView = createLevelEntry(mode, level);

function paint(): void {
  draw(context, game, game.elapsed, terminalElapsed);
}

function fitCanvas(): void {
  const box = canvas.getBoundingClientRect();
  if (!box.width || !box.height) return;
  // 限制高密度屏幕和大窗口的位图开销，逻辑坐标始终为 342 × 480。
  const density = Math.min(window.devicePixelRatio || 1, 3, 1920 / box.height);
  const width = Math.max(1, Math.min(1920, Math.round(box.width * density)));
  const height = Math.max(1, Math.min(1920, Math.round(box.height * density)));
  if (canvas.width === width && canvas.height === height) return;
  canvas.width = width;
  canvas.height = height;
  context.setTransform(width / logicalWidth, 0, 0, height / logicalHeight, 0, 0);
  paint();
}

function watchDensity(): void {
  fitCanvas();
  const query = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
  query.addEventListener('change', watchDensity, { once: true });
}

function icon(): void {
  mute.replaceChildren(createElement(muted ? VolumeX : Volume2));
  mute.title = muted ? '取消静音' : '静音';
  mute.setAttribute('aria-label', mute.title);
  mute.setAttribute('aria-pressed', String(muted));
}

function stopFeedback(): void {
  game.sounds.length = 0;
  stopHaptics();
  stopAudio();
}

function playPending(): void {
  if (!game.sounds.length) return;
  const pending = game.sounds.splice(0);
  if (muted || document.hidden || game.phase !== 'playing') return;
  for (const sound of pending) {
    // 触顶的最后一推只震强喷，停点后自主触顶也走同一条路径。
    if (sound === 'release' || sound === 'burst' || (sound === 'push' && !game.forced)) pulse(sound);
    void playAudio(sound, game);
  }
}

function handleAction(action: Action, occurredAt?: number): void {
  if (game.phase !== 'playing' || game.forced) return;
  const held = game.held;
  let multiplier = 1;
  if (action === 'push' && held) multiplier = rhythm.pushMultiplier(occurredAt);
  act(game, action, multiplier);
  if (action !== 'push' && held === game.held) return;
  impact(action, game);
  if (action === 'cancel') stopFeedback();
  else if (action === 'hold' && !muted && !document.hidden) {
    pulse('hold');
    void playAudio('hold', game);
  }
  playPending();
}

function sendAction(action: Action, occurredAt?: number): void {
  if (action === 'push' || action === 'hold') levelEntryView.dismissIntro();
  handleAction(action, occurredAt);
}

const controls = bindControls(push, hold, sendAction);

function text(selector: string, value: string): void {
  document.querySelector<HTMLElement>(selector)!.textContent = value;
}

function updateScore(): void {
  if (mode !== 'endless') return;
  const count = String(game.fed);
  if (fed.textContent !== count) fed.textContent = count;
  const leaving = game.handoffRemaining > 0;
  score.toggleAttribute('data-fed', leaving);
  const label = `第 ${leaving ? game.fed : game.fed + 1} 只`;
  if (target.textContent !== label) {
    target.textContent = label;
    fullness.setAttribute('aria-label', `${label}饱腹度`);
  }
}

function finish(): void {
  const summary = summarize(game);
  renderReport(summary, {
    report,
    resultTitle,
    reason: document.querySelector<HTMLElement>('#reason')!,
    elapsed: document.querySelector<HTMLElement>('#elapsed')!,
    longest: document.querySelector<HTMLElement>('#longest')!,
    widest: document.querySelector<HTMLElement>('#widest')!,
    peak: document.querySelector<HTMLElement>('#peak')!,
    accidents: document.querySelector<HTMLElement>('#accidents')!,
  });
  records.render(summary, personalBest, share);
  controls.cancel();
  hold.setAttribute('aria-pressed', 'false');
  push.disabled = true;
  hold.disabled = true;
  retry.focus({ preventScroll: true });
}

function render(now: number): void {
  const delta = previousTime === undefined ? 0 : Math.min((now - previousTime) / 1000, 0.05);
  previousTime = now;
  if (document.hidden) accumulator = 0;
  else if (game.phase === 'playing' && !levelEntryView.introOpen) {
    accumulator += delta;
    while (accumulator >= fixedStep && game.phase === 'playing') {
      step(game, fixedStep);
      accumulator -= fixedStep;
    }
    if (game.phase !== 'playing') {
      terminalElapsed = 0;
      stopFeedback();
      resetImpact();
    }
  }
  if (game.phase !== 'playing' && !document.hidden) terminalElapsed += delta;
  if (wasForced && !game.forced && game.held) handleAction('cancel');
  wasForced = game.forced;
  playPending();
  paint();
  rhythm.update(game.phase === 'playing');

  const pressure = Math.floor(game.pressure);
  updateScore();
  canvas.setAttribute('aria-label', `肠压 ${pressure}%`);
  fullness.setAttribute('aria-valuenow', String(Math.floor(game.fullness)));
  fill.style.width = `${game.fullness}%`;
  percent.textContent = `${Math.floor(game.fullness)}%`;
  hold.setAttribute('aria-pressed', String(game.held && !game.forced));
  hold.disabled = game.phase !== 'playing';
  controls.lockHold(game.forced);

  const nextStatus = game.forced ? '强制喷射，暂时无法夹紧' : game.handoffRemaining > 0 ? '换怪中'
    : game.feedback === 'hit' ? '怪物接住了，正在进食'
    : game.feedback === 'miss' ? '怪物没接住' : game.pressure >= 90 ? '肠压过高，即将失控'
    : game.pressure >= 60 && game.held ? '夹紧中，肠压正在自动上升' : '';
  if (nextStatus && nextStatus !== announced) status.textContent = nextStatus;
  else if (!nextStatus) status.textContent = '';
  announced = nextStatus;

  if (game.phase !== 'playing') {
    if (terminalElapsed >= terminalHold) {
      if (report.hidden) finish();
      return;
    }
  }
  requestAnimationFrame(render);
}

mute.addEventListener('click', () => {
  muted = !muted;
  if (muted) stopFeedback();
  else void unlockAudio();
  icon();
});

retry.addEventListener('click', () => {
  stopFeedback();
  resetImpact();
  game = createGame(mode, level?.id);
  rhythm.beginSession();
  levelEntryView.closeMenu();
  levelEntryView.showIntro(level);
  updateScore();
  wasForced = false;
  terminalElapsed = 0;
  accumulator = 0;
  announced = '';
  previousTime = undefined;
  report.hidden = true;
  personalBest.hidden = true;
  share.hidden = true;
  records.reset();
  push.disabled = false;
  hold.disabled = false;
  controls.cancel();
  requestAnimationFrame(render);
});

share.addEventListener('click', () => {
  records.share();
});

function clearInputs(): void {
  controls.cancel();
  stopFeedback();
  resetImpact();
  hold.setAttribute('aria-pressed', 'false');
  previousTime = undefined;
  accumulator = 0;
  rhythm.resetOnResume();
}

window.addEventListener('blur', clearInputs);
window.addEventListener('pagehide', clearInputs);
document.addEventListener('visibilitychange', clearInputs);
window.addEventListener('pageshow', event => {
  if (event.persisted) clearInputs();
});
window.addEventListener('pointercancel', stopHaptics, true);
window.addEventListener('pointerup', event => {
  if (!muted && game.phase === 'playing' && (event.target === push || event.target === hold)) void unlockAudio();
}, true);

icon();
watchDensity();
new ResizeObserver(fitCanvas).observe(canvas);
levelEntryView.showIntro(level);
requestAnimationFrame(render);
