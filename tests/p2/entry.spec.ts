import { expect, test, type Page } from '@playwright/test';

const entry = new URL('../../dist/index.html', import.meta.url);
const start = Date.UTC(2026, 0, 1);

async function release(page: Page, taps: number): Promise<void> {
  await page.keyboard.down('d');
  for (let i = 0; i < taps; i += 1) await page.keyboard.press('a');
  await page.keyboard.up('d');
}

test('?level=03 显示关卡名与变化说明，重试仍留在同一近距关', async ({ page }) => {
  test.setTimeout(60_000);
  const url = new URL(entry);
  url.search = '?level=03';
  await page.clock.install({ time: start });
  await page.clock.pauseAt(start + 10_000);
  await page.goto(url.href);
  await expect(page.locator('#game-canvas')).toBeVisible();
  await expect(page).toHaveTitle(/半截留着/);

  await page.clock.runFor(16_000);
  const report = page.locator('#report');
  await expect(report).toBeVisible();
  await expect(page.locator('#dispatch-title')).toContainText('第 03 关');
  await expect(page.locator('#dispatch-title')).toContainText('半截留着');
  await expect(page.locator('#level-note')).toHaveText(/初距更近/);

  await page.locator('#retry').click();
  await expect(report).toBeHidden();
  await expect(page.locator('#level-note')).toBeHidden();
  await page.clock.runFor(16_000);
  await expect(report, '重试仍按 03 的近距离被咬').toBeVisible();
  await expect(page.locator('#dispatch-title')).toContainText('半截留着');
});

for (const id of ['05', '09', '10', '15']) {
  test(`关卡 ${id} 能加载、投喂并绘制变化状态`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const url = new URL(entry);
    url.search = `?level=${id}`;
    await page.clock.install({ time: start });
    await page.clock.pauseAt(start + 10_000);
    await page.goto(url.href);
    await expect(page.locator('#game-canvas')).toBeVisible();
    await page.clock.runFor(32);
    await release(page, 8);
    await page.clock.runFor(2_600);
    await page.screenshot({ path: `logs/playwright/p2-level-${id}.png` });
    expect(errors).toEqual([]);
  });
}
