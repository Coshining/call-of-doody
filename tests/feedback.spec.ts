import { expect, type Page } from '@playwright/test';
import { mobile, test } from './offline';

test.use({
  page: async ({ page }, use) => {
    const start = Date.UTC(2026, 0, 1);
    await page.clock.install({ time: start });
    await page.clock.pauseAt(start + 10_000);
    await use(page);
  },
});

async function targets(game: Page) {
  return game.evaluate(() => {
    function button(id: string) {
      const node = document.getElementById(id)!;
      const { left, top, width, height } = node.getBoundingClientRect();
      const x = left + width / 2;
      const y = top + height / 2;
      if (!node.contains(document.elementFromPoint(x, y))) throw new Error(`${id} 中心被遮挡`);
      return { x, y, width, height };
    }
    return { push: button('push'), hold: button('hold'), mute: button('mute') };
  });
}

async function pixels(game: Page) {
  return game.locator('#game-canvas').evaluate(canvas => {
    if (!(canvas instanceof HTMLCanvasElement)) throw new Error('缺少战场画布');
    const grid = document.createElement('canvas');
    grid.width = 342;
    grid.height = 480;
    const ctx = grid.getContext('2d')!;
    ctx.drawImage(canvas, 0, 0, grid.width, grid.height);
    // 只比对两道警戒线的黄黑纹路，避开会随动作更新的头像和战术文字。
    const borders = [124, 426].map(y => {
      const { data } = ctx.getImageData(0, y, grid.width, 1);
      return Array.from(data.filter((_, i) => i % 4 === 0), red => red > 150);
    });
    const { data } = ctx.getImageData(145, 190, 52, 110);
    let violet = 0, lime = 0, pink = 0;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (b > 190 && b - r > 60 && g < 135) violet++;
      if (g > 210 && g - r > 25 && b < 140) lime++;
      if (r > 210 && g < 130 && b > 105 && b - g > 30) pink++;
    }
    return { borders, violet, lime, pink };
  });
}

const desktop = { viewport: { width: 1366, height: 768 } };
for (const [device, options] of Object.entries({ mobile, desktop })) {
  test.describe(`摩屎电码 · ${device}`, () => {
    test.use(options);

    async function scene(game: Page, action: 'push' | 'hold') {
      await game.clock.runFor(32);
      const initial = await targets(game);
      const { borders } = await pixels(game);
      const key = action === 'push' ? 'a' : 'd';
      const cdp = device === 'mobile' ? await game.context().newCDPSession(game) : undefined;
      const point = (id: number, { x, y }: typeof initial.push) => ({ id, x, y });
      const first = point(1, initial[action]);
      const second = point(2, initial.push);
      if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [first] });
      else await game.keyboard.down(key);

      return {
        async charge(taps: number) {
          for (let i = 0; i < taps; i++) {
            if (!cdp) await game.keyboard.press('a');
            else {
              await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [first, second] });
              await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [second] });
            }
          }
        },
        async lift() {
          if (!cdp) return game.keyboard.up(key);
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await cdp.detach();
        },
        async capture(name: string, ms: number) {
          await game.clock.runFor(ms);
          await game.screenshot({ path: `logs/playwright/fx-${device}-${name}.png` });
          const frame = await pixels(game);
          expect.soft(await targets(game), `${name}：操作触点不漂移`).toEqual(initial);
          frame.borders.forEach((row, index) => {
            const changed = row.filter((gold, x) => gold !== borders[index][x]).length;
            expect.soft(changed, `${name}：${index ? '下' : '上'}警戒线变化像素`).toBeLessThan(5);
          });
          return frame;
        },
      };
    }

    test('单点用力 80ms，出口出现电紫荧光绿糖点', async ({ game }) => {
      const input = await scene(game, 'push');
      const dot = await input.capture('push-80ms', 80);
      await expect(game.locator('#push')).toHaveAttribute('data-down', '');
      await input.lift();
      expect(dot.violet, '电紫糖壳').toBeGreaterThan(5);
      expect(dot.lime, '荧光绿糖芯').toBeGreaterThan(5);
    });

    test('刚夹紧 80ms、高压夹紧、松手 450ms 大份点划', async ({ game }) => {
      const input = await scene(game, 'hold');
      const hold = game.locator('#hold');
      await input.capture('hold-80ms', 80);
      await expect(hold).toHaveAttribute('aria-pressed', 'true');
      await input.charge(11);
      // 88% 起自动增压，等点按冲击退去，留出触顶余量。
      await input.capture('high-pressure', 320);
      await expect(hold).toHaveAttribute('aria-pressed', 'true');
      await expect(game.locator('#game-canvas')).toHaveAccessibleName(/^肠压 9\d%$/);
      await input.lift();
      const wire = await input.capture('release-450ms', 450);
      await expect(hold).toHaveAttribute('aria-pressed', 'false');
      await expect(game.locator('#game-canvas')).toHaveAccessibleName('肠压 0%');
      expect(wire.violet, '大份电紫糖壳').toBeGreaterThan(100);
      expect(wire.lime, '大份荧光绿点划').toBeGreaterThan(100);
    });

    test('触顶强喷，锁定期间可见粉色电码', async ({ game }) => {
      const input = await scene(game, 'hold');
      await input.charge(13);
      const burst = await input.capture('burst-192ms', 192);
      await input.lift();
      await expect(game.locator('#hold')).toHaveAttribute('aria-disabled', 'true');
      await expect(game.getByRole('status')).toContainText('强制喷射');
      expect(burst.pink, '强喷粉色糖壳').toBeGreaterThan(80);
    });
  });
}

type Vibration = '正常' | '静音' | '减少动态效果' | '缺失' | '抛错';
type VibrationProbe = typeof window & { vibrationRequests: number[][] };

function observeVibration(mode: Vibration) {
  const requests: number[][] = [];
  (window as VibrationProbe).vibrationRequests = requests;
  function vibrate(pattern: VibratePattern) {
    requests.push(Array.isArray(pattern) ? [...pattern] : [pattern]);
    if (mode === '抛错') throw new DOMException('宿主拒绝震动', 'NotAllowedError');
    return true;
  }
  Object.defineProperty(navigator, 'vibrate', { value: mode === '缺失' ? undefined : vibrate });
}

for (const mode of ['正常', '静音', '减少动态效果', '缺失', '抛错'] as const) {
  test.describe(`手机震动 · ${mode}`, () => {
    test.use({
      ...mobile,
      reducedMotion: mode === '减少动态效果' ? 'reduce' : 'no-preference',
      page: async ({ page }, use) => {
        await page.addInitScript(observeVibration, mode);
        await use(page);
      },
    });

    test('夹紧、用力、松手和触顶按偏好反馈，不阻塞操作', async ({ game }) => {
      await game.bringToFront();
      await game.clock.runFor(32);
      if (mode === '静音') {
        await game.locator('#mute').tap();
        await expect(game.locator('#mute')).toHaveAttribute('aria-pressed', 'true');
      }

      async function check(action: string, ms = 48) {
        await game.clock.runFor(ms);
        const calls = await game.evaluate(() => (window as VibrationProbe).vibrationRequests.splice(0));
        // 奇数下标是停顿；0 和空数组只会取消震动。
        const pulses = calls.filter(pattern => pattern.some((ms, i) => i % 2 === 0 && ms > 0));
        if (mode === '正常' || mode === '抛错') {
          expect(pulses, `${action} 应请求有效震动`).not.toHaveLength(0);
          for (const pattern of pulses) {
            expect(pattern.every(ms => Number.isInteger(ms) && ms >= 0), `${action} 震动参数`).toBe(true);
          }
        } else expect(pulses, `${mode}时${action}不应震动`).toEqual([]);
      }

      const canvas = game.locator('#game-canvas');
      await game.keyboard.down('d');
      await check('夹紧');
      await game.locator('#push').tap();
      await check('用力');
      await expect(canvas).toHaveAccessibleName('肠压 8%');
      await game.keyboard.up('d');
      await check('松手');
      await expect(canvas).toHaveAccessibleName('肠压 0%');

      // 主动释放结束后，靠自动增压触顶，避免将最后一次点按误认作强喷震动。
      await game.clock.runFor(800);
      await game.keyboard.down('d');
      for (let i = 0; i < 12; i++) await game.keyboard.press('a');
      await check('连续蓄压', 320);
      await expect(canvas).toHaveAccessibleName('肠压 99%');
      await check('强喷');
      await expect(game.getByRole('status')).toContainText('强制喷射');
      await game.keyboard.up('d');
    });
  });
}

type AudioProbe = typeof window & { outputPeak: () => number };

function observeOutput() {
  if (!window.AudioContext) return;
  const meters = new Map<BaseAudioContext, AnalyserNode>();
  // 旁听通往扬声器的最终混音，不替换声源、增益或真实输出。
  AudioNode.prototype.connect = new Proxy(AudioNode.prototype.connect, {
    apply(connect, source: AudioNode, args: [AudioNode | AudioParam, number?, number?]) {
      const result: AudioNode | void = Reflect.apply(connect, source, args);
      const ctx = source.context;
      if (ctx instanceof AudioContext && args[0] === ctx.destination) {
        const meter = meters.get(ctx) ?? ctx.createAnalyser();
        meter.fftSize = 32768;
        meters.set(ctx, meter);
        source.connect(meter, args[1] ?? 0);
      }
      return result;
    },
  });
  (window as AudioProbe).outputPeak = () => {
    let peak = 0;
    for (const [ctx, meter] of meters) {
      if (ctx.state !== 'running') continue;
      const samples = new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(samples);
      for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
    }
    return peak;
  };
}

test.describe('离线合成音效', () => {
  test.use({
    page: async ({ page }, use) => {
      await page.addInitScript(observeOutput);
      await use(page);
    },
  });

  test('单点用力后扬声器端有非静音波形', async ({ game }) => {
    test.skip(!await game.evaluate(() => Boolean(window.AudioContext)), '浏览器未提供 Web Audio');
    await game.clock.runFor(32);
    const peak = () => game.evaluate(() => (window as AudioProbe).outputPeak());
    expect(await peak(), '操作前应安静').toBe(0);
    await game.keyboard.press('a');
    await game.clock.runFor(32);
    // Web Audio 用独立的设备时钟，轮询真实采样而非等待固定的游戏帧数。
    await expect.poll(peak, { message: '用力音效峰值', intervals: [20, 40, 80] }).toBeGreaterThan(0.001);
  });
});
