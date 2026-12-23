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

async function releaseLarge(game: Page): Promise<void> {
  await game.keyboard.down('d');
  for (let tap = 0; tap < 10; tap++) await game.keyboard.press('a');
  await game.clock.runFor(32);
  await expect(game.locator('#game-canvas')).toHaveAccessibleName(/^肠压 8[0-2]%$/);
  await game.keyboard.up('d');
}

async function capture(game: Page, name: string) {
  await game.screenshot({ path: `logs/playwright/attach-${name}.png` });
  return game.locator('#game-canvas').evaluate(canvas => {
    if (!(canvas instanceof HTMLCanvasElement)) throw new Error('缺少游戏画布');
    const grid = document.createElement('canvas');
    grid.width = 342;
    grid.height = 480;
    const ctx = grid.getContext('2d');
    if (!ctx) throw new Error('无法读取画布像素');
    ctx.drawImage(canvas, 0, 0, grid.width, grid.height);
    const { data } = ctx.getImageData(0, 0, grid.width, grid.height);

    // 警戒线下方中央 64 像素，排除警戒线自身的黄黑斜纹。
    let yellow = 0;
    for (let y = 130; y < 146; y++) {
      for (let x = 139; x < 203; x++) {
        const i = (y * grid.width + x) * 4;
        if (data[i] > 230 && data[i + 1] > 185 && data[i + 2] < 165) yellow++;
      }
    }

    // 从出口向下逐行找实体，忽略逆光背景和仅 1.5 像素宽的虚线。
    const gaps: number[] = [];
    for (let y = 190; y < 270; y++) {
      let solid = 0;
      for (let x = 163; x < 179; x++) {
        const i = (y * grid.width + x) * 4;
        if (data[i + 3] > 200 && data[i + 1] < 170) solid++;
      }
      if (solid < 5) gaps.push(y);
    }
    return { yellow, gaps };
  });
}

const desktop = { viewport: { width: 1366, height: 768 } };
for (const [device, options] of Object.entries({ mobile, desktop })) {
  test.describe(device, () => {
    test.use(options);

    test('初始和用力时腰部中央紧贴通讯窗警戒线', async ({ game }) => {
      await game.clock.runFor(32);
      const idle = await capture(game, `${device}-idle`);
      await game.keyboard.press('a');
      await game.clock.runFor(32);
      const push = await capture(game, `${device}-push`);
      expect.soft(idle.yellow, '初始腰部露黄像素').toBeLessThan(5);
      expect.soft(push.yellow, '用力腰部露黄像素').toBeLessThan(5);
    });

    test('大份排出和接食咀嚼时上端连续，吞完或夹断后脱离出口', async ({ game }) => {
      const gauge = game.getByRole('progressbar', { name: /饱腹/ });
      await game.clock.runFor(32);
      await releaseLarge(game);
      await game.clock.runFor(320);
      await expect(gauge).toHaveAttribute('aria-valuenow', '0');
      const emitting = await capture(game, `${device}-emit`);
      expect.soft(emitting.gaps.filter(y => y < 222).length, '排出中上端断行数').toBeLessThan(2);

      await game.clock.runFor(288);
      await expect(gauge).toHaveAttribute('aria-valuenow', /^[1-9]\d?$/);
      const caught = await capture(game, `${device}-caught`);
      expect.soft(caught.gaps.length, '刚接住时上端断行数').toBeLessThan(2);
      await game.clock.runFor(720);
      const chewing = await capture(game, `${device}-chew`);
      expect.soft(chewing.gaps.length, '咀嚼中上端断行数').toBeLessThan(2);

      await game.clock.runFor(1_872);
      const swallowed = await capture(game, `${device}-swallowed`);
      expect.soft(swallowed.gaps.filter(y => y < 222).length, '吞完后出口应露空').toBeGreaterThan(26);
      await releaseLarge(game);
      await game.clock.runFor(256);
      await game.keyboard.down('d');
      await game.clock.runFor(160);
      const cut = await capture(game, `${device}-cut`);
      expect.soft(cut.gaps.filter(y => y < 208).length, '夹断后出口应露空').toBeGreaterThan(12);
      await game.keyboard.up('d');
    });
  });
}
