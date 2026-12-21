import { expect, type Locator } from '@playwright/test';
import { assertNoScroll, mobile, test } from './offline';

// 固定采样网格，让不同设备像素比下的覆盖率、色块和运动面积可比。
async function sample(canvas: Locator): Promise<number[]> {
  return canvas.evaluate(element => {
    if (!(element instanceof HTMLCanvasElement)) throw new Error('缺少游戏画布');
    const grid = document.createElement('canvas');
    grid.width = 114;
    grid.height = 160;
    const ctx = grid.getContext('2d');
    if (!ctx) throw new Error('无法读取画布像素');
    ctx.drawImage(element, 0, 0, grid.width, grid.height);
    const { data } = ctx.getImageData(0, 0, grid.width, grid.height);
    const pixels: number[] = [];
    for (let i = 0; i < data.length; i += 4) {
      // 每通道保留 4 位，忽略细微的抗锯齿噪声。透明像素单独标记。
      const rgb = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
      pixels.push(data[i + 3] >= 128 ? rgb : -1);
    }
    return pixels;
  });
}

function assertDrawn(pixels: number[]): void {
  // 分开验收顶部通讯窗和下方战场，防止只有一个区域正常绘制。
  const split = Math.floor(pixels.length / 3);
  for (const area of [pixels.slice(0, split), pixels.slice(split)]) {
    const visible = area.filter(rgb => rgb !== -1);
    expect(visible.length / area.length, '画布覆盖率').toBeGreaterThan(0.9);
    const counts = new Map<number, number>();
    for (const rgb of visible) counts.set(rgb, (counts.get(rgb) ?? 0) + 1);
    expect(counts.size, '可分辨的颜色数').toBeGreaterThan(24);
    expect(Math.max(...counts.values()) / area.length, '单色占比').toBeLessThan(0.9);
  }
}

const desktop = { viewport: { width: 1366, height: 768 } };

for (const [name, options] of Object.entries({ mobile, desktop })) {
  test.describe(name, () => {
    test.use(options);

    test('离线画面完整，战场持续运动，用力后能实际投喂', async ({ game }) => {
      const canvas = game.locator('#game-canvas');
      const push = game.locator('#push');
      const gauge = game.getByRole('progressbar', { name: /饱腹/ });
      await assertNoScroll(game);
      for (const target of [canvas, push, game.locator('#hold'), game.locator('#mute'), gauge]) {
        await expect(target).toBeInViewport({ ratio: 0.99 });
      }
      await expect(gauge).toHaveAttribute('aria-valuenow', '0');
      await expect(async () => assertDrawn(await sample(canvas))).toPass({ timeout: 5000 });
      const before = await sample(canvas);
      await game.screenshot({ path: `logs/playwright/${name}-start.png` });

      const field = before.slice(Math.floor(before.length / 3));
      await expect.poll(async () => {
        const current = (await sample(canvas)).slice(-field.length);
        return current.filter((rgb, i) => rgb !== field[i]).length / field.length;
      }, { message: '战场变化像素比例' }).toBeGreaterThan(0.01);

      if (name === 'mobile') await push.tap();
      else await push.click();
      await expect(gauge).toHaveAttribute('aria-valuenow', /^[1-9]\d?$/);
      assertDrawn(await sample(canvas));
      await game.screenshot({ path: `logs/playwright/${name}-fed.png` });
      await assertNoScroll(game);
    });
  });
}
