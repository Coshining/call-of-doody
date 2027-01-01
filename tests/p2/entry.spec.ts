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

test('?level=02 默认启用呼吸拍提示与开关，静音仍可游玩', async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const url = new URL(entry);
  url.search = '?level=02';
  await page.clock.install({ time: start });
  await page.clock.pauseAt(start + 10_000);
  await page.goto(url.href);
  await expect(page.locator('#game-canvas')).toBeVisible();
  await expect(page.locator('#rhythm-toggle')).toBeVisible();
  await expect(page.locator('#rhythm-toggle')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#beat')).toBeVisible();

  await page.locator('#mute').click();
  await expect(page.locator('#mute')).toHaveAttribute('aria-pressed', 'true');
  await page.clock.runFor(32);
  await page.keyboard.down('d');
  await page.keyboard.press('a');
  await page.clock.runFor(32);
  await expect(page.locator('#game-canvas')).toHaveAccessibleName(/肠压/);
  await page.keyboard.up('d');
  expect(errors).toEqual([]);
});

test('?level=02 连击满 4 次后节拍提示进入强化态，错拍移除', async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const url = new URL(entry);
  url.search = '?level=02';
  await page.clock.install({ time: start });
  await page.clock.pauseAt(start + 10_000);
  await page.goto(url.href);
  await expect(page.locator('#game-canvas')).toBeVisible();

  await page.keyboard.down('d');
  const tapPush = () => page.evaluate(() => {
    document.getElementById('push')!.dispatchEvent(
      new MouseEvent('click', { detail: 0, bubbles: true, cancelable: true }),
    );
  });

  // 前三拍建立连击，不出现强化态。
  for (let index = 0; index < 3; index += 1) {
    await page.clock.runFor(600);
    await tapPush();
  }
  await expect(page.locator('#beat')).not.toHaveAttribute('data-combo');

  // 第四拍踩准触发强化态。
  await page.clock.runFor(600);
  await tapPush();
  await expect(page.locator('#beat')).toHaveAttribute('data-combo', '');

  // 半拍错拍后移除强化态。
  await page.clock.runFor(150);
  await tapPush();
  await expect(page.locator('#beat')).not.toHaveAttribute('data-combo');

  await page.keyboard.up('d');
  expect(errors).toEqual([]);
});

for (const [name, search] of [['P0 单关', '?mode=single'], ['P1 无尽', '']] as const) {
  test(`${name}不显示节奏开关与节拍提示`, async ({ page }) => {
    test.setTimeout(60_000);
    const url = new URL(entry);
    url.search = search;
    await page.clock.install({ time: start });
    await page.clock.pauseAt(start + 10_000);
    await page.goto(url.href);
    await expect(page.locator('#game-canvas')).toBeVisible();
    await expect(page.locator('#rhythm-toggle')).toBeHidden();
    await expect(page.locator('#beat')).toBeHidden();
  });
}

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
