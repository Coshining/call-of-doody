import { PARAMETERS, type Game, type Sound } from '../game';
import { grunt, latch } from './voice';

type Tone = Exclude<Sound, 'push'>;
type Cue = Sound | 'hold';
const tones: Record<Tone, readonly [number, number, OscillatorType]> = {
  rumble: [78, 0.18, 'sine'], release: [240, 0.12, 'sawtooth'],
  swallow: [420, 0.09, 'sine'], burst: [62, 0.2, 'square'],
};
const interval: Record<Cue, number> = {
  push: 0.155, hold: 0.125, release: 0.12, rumble: 0.35, swallow: 0.09, burst: 0.2,
};

let audio: AudioContext | undefined;
let output: WaveShaperNode | undefined;
const active = new Set<AudioScheduledSourceNode>();
const last = new Map<Cue, number>();
let nasal = true;
let lastCharge = -Infinity;
let generation = 0;

function limiter(ctx: AudioContext): WaveShaperNode {
  const node = ctx.createWaveShaper();
  // 所有声源相加后再软限幅，夹紧、用力、爆裂同时响也不超过 0.24。
  const curve = new Float32Array(1025);
  for (let i = 0; i < curve.length; i++) curve[i] = 0.24 * Math.tanh((i / 512 - 1) * 3);
  node.curve = curve;
  node.connect(ctx.destination);
  return node;
}

export function stopAudio(): void {
  generation++;
  try {
    output?.disconnect();
    for (const source of active) {
      source.disconnect();
      source.stop();
    }
    if (document.hidden && audio?.state === 'running') void audio.suspend().catch(() => undefined);
  } catch {
    // 系统可能已回收设备，丢弃整个旧混音通道。
  }
  output = undefined;
  active.clear();
  last.clear();
  lastCharge = -Infinity;
  nasal = true;
}

export async function unlockAudio(): Promise<void> {
  try {
    if (document.hidden || !window.AudioContext) return;
    if (!audio || audio.state === 'closed') {
      audio = new AudioContext();
      audio.onstatechange = () => {
        if (audio?.state !== 'running') stopAudio();
      };
    }
    if (audio.state !== 'running') await audio.resume();
  } catch {
    // 宿主可能只认可抬指手势，下一次交互仍可重试。
  }
}

function start(source: AudioScheduledSourceNode, duration?: number): void {
  source.onended = () => {
    source.disconnect();
    active.delete(source);
  };
  source.start();
  active.add(source);
  if (duration !== undefined) source.stop(source.context.currentTime + duration);
}

function tone(ctx: AudioContext, bus: AudioNode, cue: Tone): void {
  const now = ctx.currentTime;
  const [frequency, duration, type] = tones[cue];
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(cue === 'rumble' ? 0.075 : 0.14, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
  gain.connect(bus);
  const oscillator = ctx.createOscillator();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  if (cue === 'release' || cue === 'burst') {
    oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.45, now + duration);
  }
  oscillator.connect(gain);
  start(oscillator, duration);
}

function play(ctx: AudioContext, cue: Cue, strain: number): void {
  const now = ctx.currentTime;
  if (now - (last.get(cue) ?? -Infinity) < interval[cue]) return;
  last.set(cue, now);
  const bus = output ??= limiter(ctx);
  if (cue === 'hold') start(latch(ctx, bus));
  else if (cue === 'push') {
    start(grunt(ctx, bus, strain, nasal, false));
    nasal = !nasal;
  } else {
    tone(ctx, bus, cue);
    if (cue === 'rumble' && strain >= 0.82 && strain < 1 && now - lastCharge > 1.25
      && now - (last.get('push') ?? -Infinity) > 0.4) {
      start(grunt(ctx, bus, strain, true, true));
      lastCharge = now;
    }
  }
}

export async function playAudio(cue: Cue, game: Game): Promise<void> {
  const strain = game.forced ? 1 : game.held ? 0.2 + 0.8 * game.pressure / PARAMETERS.maxPressure : 0;
  try {
    if (audio?.state !== 'running') {
      if (cue === 'rumble' || cue === 'swallow' || cue === 'burst') return;
      const token = ++generation;
      const inputTime = performance.now();
      await unlockAudio();
      // 只允许当前手势等一次短解锁，不把旧输入带到后续手势或下一局。
      if (token !== generation || performance.now() - inputTime > 65) return;
    }
    if (audio?.state === 'running' && !document.hidden) play(audio, cue, strain);
  } catch {
    // 音频节点不可用时丢弃本次声音，不影响操作、模拟或震动。
  }
}
