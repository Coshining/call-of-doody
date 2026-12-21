import { expect, type Page } from '@playwright/test';
import { assertNoScroll, mobile, test } from './offline';

test.use({
  ...mobile,
  // 在离线 fixture 导航前接管动画帧，按键和页面加载耗时不影响投喂节奏。
  page: async ({ page }, use) => {
    const start = Date.UTC(2026, 0, 1);
    await page.clock.install({ time: start });
    await page.clock.pauseAt(start + 10_000);
    await use(page);
  },
});

async function feed(game: Page): Promise<void> {
  const hold = game.locator('#hold');
  const canvas = game.locator('#game-canvas');
  await game.keyboard.down('d');
  for (let tap = 0; tap < 10; tap++) await game.keyboard.press('a');
  await game.clock.runFor(32);
  await expect(hold).toHaveAttribute('aria-pressed', 'true');
  await expect(canvas).toHaveAccessibleName(/^肠压 8[0-2]%$/);
  await game.keyboard.up('d');
  await game.clock.runFor(32);
  await expect(hold).toHaveAttribute('aria-pressed', 'false');
  await expect(canvas).toHaveAccessibleName('肠压 0%');
}

test('连续蓄压投喂获胜，战报冻结，重开后可再次投喂', async ({ game }) => {
  test.setTimeout(90_000);
  const gauge = game.getByRole('progressbar', { name: /饱腹/ });
  const report = game.locator('#report');
  const stats = report.locator('dl dd');
  const hold = game.locator('#hold');
  const push = game.locator('#push');
  const canvas = game.locator('#game-canvas');
  await game.clock.runFor(32);
  await expect(report).toBeHidden();
  await expect(gauge).toHaveAttribute('aria-valuenow', '0');

  let fullness = 0;
  for (let round = 1; round <= 10 && fullness < 100; round++) {
    await feed(game);
    await game.clock.runFor(4_200 - 64);
    const next = Number(await gauge.getAttribute('aria-valuenow'));
    expect(next, `第 ${round} 轮应实际增加饱腹度`).toBeGreaterThan(fullness);
    fullness = next;
  }

  await expect(gauge).toHaveAttribute('aria-valuenow', '100');
  await expect(report).toBeVisible();
  await expect(report).toHaveAttribute('data-phase', 'won');
  await expect(report.locator('#outcome')).toContainText('任务成功');
  await expect(report.locator('dl dt')).toHaveText([
    '本局用时', '单次最长', '最大粗细', '最高肠压', '失控事故',
  ]);
  const positiveLength = /^(?!0\.0 )\d+\.\d 厘米$/;
  await expect(stats).toHaveText([
    /^[1-9]\d*\.\d 秒$/, positiveLength, positiveLength, /^8[0-2]%$/, '0 次',
  ]);
  await expect(hold).toBeDisabled();
  await expect(push).toBeDisabled();
  await assertNoScroll(game);
  await game.screenshot({ path: 'logs/playwright/mobile-won.png' });

  const results = await stats.allTextContents();
  const frame = await canvas.screenshot();
  await game.keyboard.down('d');
  await game.keyboard.press('a');
  await game.clock.runFor(500);
  await game.keyboard.up('d');
  await game.clock.runFor(4_200);
  await expect(report).toHaveAttribute('data-phase', 'won');
  await expect(stats).toHaveText(results);
  await expect(gauge).toHaveAttribute('aria-valuenow', '100');
  expect(await canvas.screenshot()).toEqual(frame);

  await report.getByRole('button', { name: '再来一局' }).tap();
  await game.clock.runFor(32);
  await expect(report).toBeHidden();
  await expect(hold).toBeEnabled();
  await expect(push).toBeEnabled();
  await expect(hold).toHaveAttribute('aria-pressed', 'false');
  await expect(canvas).toHaveAccessibleName('肠压 0%');
  await expect(gauge).toHaveAttribute('aria-valuenow', '0');
  await feed(game);
  await game.clock.runFor(1_500);
  await expect(gauge).toHaveAttribute('aria-valuenow', /^[1-9]\d?$/);
});
