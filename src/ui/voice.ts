type Formant = readonly [startHz: number, endHz: number, q: number, level: number];

function resonate(source: AudioBufferSourceNode, output: AudioNode, bands: readonly Formant[]): void {
  const ctx = source.context;
  const now = ctx.currentTime;
  for (const [start, end, q, level] of bands) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(start, now);
    filter.frequency.linearRampToValueAtTime(end, now + 0.085);
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = level;
    source.connect(filter).connect(gain).connect(output);
  }
}

function noise(): number {
  return Math.random() * 2 - 1;
}

// 声门气流的变化率：缓开、急闭、闭合休止。正负半波面积相抵。
function glottis(phase: number, closing: number): number {
  const opening = 0.38;
  if (phase < opening) return closing / opening * Math.sin(Math.PI * phase / opening);
  if (phase < opening + closing) return -Math.sin(Math.PI * (phase - opening) / closing);
  return 0;
}

export function grunt(
  ctx: AudioContext, output: AudioNode, strain: number, nasal: boolean, charging: boolean,
): AudioBufferSourceNode {
  const duration = charging ? 0.23 : 0.136 + strain * 0.044 + noise() * 0.009;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  const pitch = 106 + strain * 60 + noise() * 4;
  const closing = 0.16 - strain * 0.055;
  let phase = 0;
  let jitter = 1;
  let shimmer = 1;
  for (let i = 0; i < samples.length; i++) {
    const t = i / samples.length;
    // 短促上挑后收喉；高压时尾音咬住，停点蓄力只留轻声鼻哼。
    const rise = Math.min(1, t / 0.28);
    const fall = Math.max(0, (t - 0.28) / 0.72);
    const bend = charging ? 0.93 + 0.17 * t : 0.83 + 0.35 * rise - (0.48 - strain * 0.21) * fall;
    phase += pitch * bend * jitter / ctx.sampleRate;
    if (phase >= 1) {
      phase -= 1;
      jitter = 1 + noise() * 0.032;
      shimmer = 1 + noise() * 0.13;
    }
    const breath = noise() * (0.038 + 0.12 * (1 - rise + fall * fall));
    const envelope = Math.min(1, t / (charging ? 0.32 : 0.09), (1 - t) / 0.36);
    const level = charging ? 0.26 : 0.84 + strain * 0.53;
    samples[i] = (glottis(phase, closing) * shimmer + breath) * envelope * level;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  // 「嗯」闭口向鼻腔收拢，「呃」由喉底向口腔打开。
  resonate(source, output, nasal ? [
    [390, 275, 3.2, 0.68], [970, 1070, 6, 0.49], [2150, 1980, 8, 0.24],
  ] : [
    [440, 630, 4, 0.86], [1050, 1320, 6, 0.64], [2530, 2380, 8, 0.4],
  ]);
  return source;
}

export function latch(ctx: AudioContext, output: AudioNode): AudioBufferSourceNode {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.064), ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const t = i / ctx.sampleRate;
    const snap = Math.exp(-340 * t);
    const lock = t < 0.024 ? 0 : 1.4 * Math.exp(-155 * (t - 0.024));
    samples[i] = noise() * (snap + lock);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  resonate(source, output, [[2400, 1050, 3, 0.46], [690, 370, 5, 0.74]]);
  return source;
}
