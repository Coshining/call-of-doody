import { expect, type Page } from '@playwright/test';
import { assertNoScroll, mobile, test } from '../offline';

test.use({
  ...mobile,
  viewport: { width: 320, height: 568 },
  page: async ({ page }, use) => {
    const start = Date.UTC(2026, 0, 1);
    await page.clock.install({ time: start });
    await page.clock.pauseAt(start + 10_000);
    await use(page);
  },
});

async function release(page: Page, taps: number): Promise<void> {
  await page.keyboard.down('d');
  for (let i = 0; i < taps; i++) await page.keyboard.press('a');
  await page.keyboard.up('d');
}

async function knockoutFrame(page: Page, name: string) {
  await page.screenshot({ path: `logs/playwright/p1-${name}.png` });
  return page.locator('#game-canvas').evaluate(canvas => {
    if (!(canvas instanceof HTMLCanvasElement)) throw new Error('缺少战场');
    const grid = document.createElement('canvas');
    grid.width = 342;
    grid.height = 480;
    const pen = grid.getContext('2d')!;
    pen.drawImage(canvas, 0, 0, grid.width, grid.height);
    const { data } = pen.getImageData(0, 0, grid.width, grid.height);
    let stamp = 0, tongue = 0, spirit = 0;
    for (let y = 180; y < 420; y++) {
      for (let x = 0; x < grid.width; x++) {
        const i = (y * grid.width + x) * 4;
        const close = (r: number, g: number, b: number) =>
          Math.abs(data[i] - r) + Math.abs(data[i + 1] - g) + Math.abs(data[i + 2] - b) < 6;
        if (x < 146 && y < 270 && close(255, 85, 68)) stamp++;
        if (x > 145 && x < 213 && y > 280 && close(255, 82, 110)) tongue++;
        // 怪魂与怪物同色，只在本体上方的飞行区域取样。
        if (x > 210 && y < 270 && close(119, 239, 208)) spirit++;
      }
    }
    return { stamp, tongue, spirit };
  });
}

test('默认无尽：强喷喂饱后连续接替，战报区分只数与末只进度，重开恢复控制', async ({ game }) => {
  test.setTimeout(120_000);
  const score = game.locator('#fed');
  const hold = game.locator('#hold');
  const meter = game.getByRole('progressbar');
  const report = game.locator('#report');
  await game.clock.runFor(32);
  await game.locator('#mute').tap();
  await expect(game).toHaveTitle(/人类最后的防线/);
  await expect(score).toHaveText('0');
  await expect(meter).toHaveAccessibleName('第 1 只饱腹度');
  const initial = await hold.boundingBox();
  for (let i = 0; i < 6; i++) {
    await release(game, 10);
    await game.clock.runFor(4200);
  }
  await expect(meter).toHaveAttribute('aria-valuenow', '91');
  await release(game, 13);
  await game.clock.runFor(624);
  const impact = await knockoutFrame(game, 'knockout');
  expect(impact.stamp).toBeGreaterThan(300);
  expect(impact.tongue).toBeGreaterThan(300);
  await game.clock.runFor(176);
  await expect(score).toHaveText('1');
  await expect(meter).toHaveAttribute('aria-valuenow', '100');
  await expect(report).toBeHidden();
  await expect(game.locator('#score')).toHaveAttribute('data-fed', '');
  const puff = await knockoutFrame(game, 'handoff');
  expect(puff.tongue).toBeLessThan(20);
  expect(puff.spirit).toBeGreaterThan(250);

  await game.clock.runFor(224);
  await expect(meter).toHaveAccessibleName('第 2 只饱腹度');
  await expect(meter).toHaveAttribute('aria-valuenow', '0');
  await expect(hold).toHaveAttribute('aria-disabled', 'true');
  const next = await knockoutFrame(game, 'spirit');
  expect(next.spirit).toBeGreaterThan(250);
  expect(await hold.boundingBox()).toEqual(initial);
  await game.clock.runFor(576);
  const cleared = await knockoutFrame(game, 'cleared');
  expect(cleared.stamp + cleared.spirit).toBeLessThan(20);
  await expect(hold).toHaveAttribute('aria-disabled', 'false');
  await release(game, 10);
  await game.clock.runFor(1500);
  await expect(meter).toHaveAttribute('aria-valuenow', '14');
  await game.screenshot({ path: 'logs/playwright/p1-next.png' });
  await game.clock.runFor(23000);
  await expect(report).toHaveAttribute('data-phase', 'lost');
  await expect(report.locator('#outcome')).toHaveText('喂饱 1 只');
  await expect(report.locator('#reason')).toHaveText('被咬了！第 2 只饱腹 14%');
  await expect(report.locator('#peak')).toHaveText('100%');
  await expect(report.locator('#accidents')).toHaveText('1 次');
  await expect(report.locator('#elapsed')).toHaveText(/^4\d\.\d 秒$/);
  const result = await report.innerText();
  await release(game, 10);
  await game.clock.runFor(2000);
  expect(await report.innerText()).toEqual(result);
  await assertNoScroll(game);
  await game.screenshot({ path: 'logs/playwright/p1-report.png' });

  await game.locator('#retry').tap();
  await game.clock.runFor(32);
  await expect(report).toBeHidden();
  await expect(score).toHaveText('0');
  await expect(meter).toHaveAccessibleName('第 1 只饱腹度');
  await expect(meter).toHaveAttribute('aria-valuenow', '0');
  await expect(game.locator('#game-canvas')).toHaveAccessibleName('肠压 0%');
  await expect(game.locator('#mute')).toHaveAttribute('aria-pressed', 'true');
  await game.locator('#push').tap();
  await game.clock.runFor(1800);
  await expect(meter).toHaveAttribute('aria-valuenow', '1');
});

test.describe('桌面近距离击败', () => {
  test.use({ viewport: { width: 1366, height: 768 }, isMobile: false, deviceScaleFactor: 1, hasTouch: false });

  test('贴近后喂满，减少动态效果保留叉眼和击败标记，不出现飞行动画', async ({ game }) => {
    test.setTimeout(90_000);
    await game.clock.runFor(10000);
    for (let i = 0; i < 6; i++) {
      await release(game, 10);
      await game.clock.runFor(3800);
    }
    await expect(game.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '91');
    await release(game, 13);
    await game.clock.runFor(624);
    const hit = await knockoutFrame(game, 'close');
    expect(hit.tongue).toBeGreaterThan(300);
    await game.emulateMedia({ reducedMotion: 'reduce' });
    await game.clock.runFor(176);
    const still = await knockoutFrame(game, 'still');
    expect(still.stamp).toBeGreaterThan(300);
    expect(still.tongue).toBeGreaterThan(300);
    expect(still.spirit).toBe(0);
    await game.clock.runFor(240);
    await expect(game.getByRole('progressbar')).toHaveAccessibleName('第 2 只饱腹度');
    const next = await knockoutFrame(game, 'still-next');
    expect(next.tongue + next.spirit).toBe(0);
  });
});
