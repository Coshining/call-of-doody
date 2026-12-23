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
  await game.clock.runFor(800);
  await expect(score).toHaveText('1');
  await expect(meter).toHaveAttribute('aria-valuenow', '100');
  await expect(report).toBeHidden();
  await expect(game.locator('#score')).toHaveAttribute('data-fed', '');
  await game.screenshot({ path: 'logs/playwright/p1-handoff.png' });

  await game.clock.runFor(400);
  await expect(meter).toHaveAccessibleName('第 2 只饱腹度');
  await expect(meter).toHaveAttribute('aria-valuenow', '0');
  await expect(hold).toHaveAttribute('aria-disabled', 'true');
  expect(await hold.boundingBox()).toEqual(initial);
  await game.clock.runFor(400);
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
