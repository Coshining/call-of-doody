import { draw } from './art';
import { act, createGame, step, type Game, type Sound } from './game';
import { bindControls } from './ui/controls';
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

let game = createGame();
let audio: AudioContext | undefined;
let muted = false;
let previousTime: number | undefined;
let accumulator = 0;
let announced = '';
let wasForced = false;
let terminalElapsed = 0;
const fixedStep = 1 / 120;
const terminalHold = 0.55;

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

async function resumeAudio(): Promise<void> {
  if (muted || document.hidden || !window.AudioContext) return;
  try {
    if (!audio || audio.state === 'closed') audio = new AudioContext();
    if (audio.state !== 'running') await audio.resume();
    playPending();
  } catch {
    // 部分宿主只允许特定手势解锁。下次操作再试，不阻塞本次输入。
  }
}

const tones: Record<Sound, readonly [number, number, OscillatorType]> = {
  push: [155, 0.07, 'triangle'], rumble: [78, 0.18, 'sine'],
  release: [240, 0.12, 'sawtooth'], swallow: [420, 0.09, 'sine'],
  burst: [62, 0.2, 'square'],
};

function play(context: AudioContext, sound: Sound): void {
  const now = context.currentTime;
  const master = context.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.12, now + 0.012);
  master.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
  master.connect(context.destination);

  const [frequency, duration, type] = tones[sound];
  const oscillator = context.createOscillator();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  if (sound === 'release' || sound === 'burst') {
    oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.45, now + duration);
  }
  oscillator.connect(master);
  oscillator.start(now);
  oscillator.stop(now + duration);
  oscillator.addEventListener('ended', () => {
    oscillator.disconnect();
    master.disconnect();
  }, { once: true });
}

function playPending(): void {
  if (!game.sounds.length) return;
  if (muted) {
    game.sounds.splice(0);
    return;
  }
  if (audio?.state !== 'running') return;
  const pending = game.sounds.splice(0);
  try {
    for (const sound of pending) play(audio, sound);
  } catch {
    // 音频设备中断时丢弃本帧音效，主循环仍需继续。
  }
}

const controls = bindControls(push, hold, action => {
  act(game, action);
});

function text(selector: string, value: string): void {
  document.querySelector<HTMLElement>(selector)!.textContent = value;
}

function finish(): void {
  report.hidden = false;
  report.dataset.phase = game.phase;
  resultTitle.textContent = game.phase === 'won' ? '任务成功' : '任务失败';
  text('#reason', game.phase === 'won' ? '怪物吃饱了，地球保住了！' : '怪物没吃饱，你被咬了！');
  text('#elapsed', `${game.elapsed.toFixed(1)} 秒`);
  text('#longest', `${game.longest.toFixed(1)} 厘米`);
  text('#widest', `${game.widest.toFixed(1)} 厘米`);
  text('#peak', `${Math.floor(game.peak)}%`);
  text('#accidents', `${game.accidents} 次`);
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
  else if (game.phase === 'playing') {
    accumulator += delta;
    while (accumulator >= fixedStep && game.phase === 'playing') {
      step(game, fixedStep);
      accumulator -= fixedStep;
    }
    if (game.phase !== 'playing') terminalElapsed = 0;
  }
  if (game.phase !== 'playing' && !document.hidden) terminalElapsed += delta;
  if (wasForced && !game.forced && game.held) act(game, 'cancel');
  wasForced = game.forced;
  playPending();
  paint();

  const pressure = Math.floor(game.pressure);
  canvas.setAttribute('aria-label', `肠压 ${pressure}%`);
  fullness.setAttribute('aria-valuenow', String(Math.floor(game.fullness)));
  fill.style.width = `${game.fullness}%`;
  percent.textContent = `${Math.floor(game.fullness)}%`;
  hold.setAttribute('aria-pressed', String(game.held && !game.forced));
  hold.disabled = game.phase !== 'playing';
  controls.lockHold(game.forced);

  const nextStatus = game.forced ? '强制喷射，暂时无法夹紧' : game.feedback === 'hit' ? '怪物接住了，正在进食'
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
  if (!muted) void resumeAudio();
  icon();
});

retry.addEventListener('click', () => {
  game = createGame();
  wasForced = false;
  terminalElapsed = 0;
  accumulator = 0;
  announced = '';
  previousTime = undefined;
  report.hidden = true;
  push.disabled = false;
  hold.disabled = false;
  controls.cancel();
  requestAnimationFrame(render);
});

function clearInputs(): void {
  controls.cancel();
  hold.setAttribute('aria-pressed', 'false');
  previousTime = undefined;
  accumulator = 0;
}

window.addEventListener('blur', clearInputs);
window.addEventListener('pagehide', clearInputs);
document.addEventListener('visibilitychange', () => {
  clearInputs();
  if (document.hidden && audio?.state === 'running') void audio.suspend().catch(() => undefined);
});
window.addEventListener('keydown', resumeAudio, true);
window.addEventListener('pointerdown', resumeAudio, true);
window.addEventListener('pointerup', resumeAudio, true);

icon();
watchDensity();
new ResizeObserver(fitCanvas).observe(canvas);
requestAnimationFrame(render);
