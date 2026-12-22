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
      return Array.from(data.filter((_, i) => i % 4 === 0), red => Number(red > 150)).join('');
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
          expect.soft(frame.borders, `${name}：战场上下边界固定`).toEqual(borders);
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
