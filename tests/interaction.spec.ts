import { expect, test } from '@playwright/test';
import { assertNoScroll, mobile } from './offline';

test.use({ viewport: mobile.viewport });

test('手机双指可独立蓄压和夹紧，触摸取消后解除夹紧', async ({ browser }) => {
  const context = await browser.newContext(mobile);
  const page = await context.newPage();
  try {
    await page.goto(new URL('../dist/index.html', import.meta.url).href);
    const hold = page.locator('#hold');
    const push = page.locator('#push');
    const holdBox = await hold.boundingBox();
    const pushBox = await push.boundingBox();
    expect(holdBox).not.toBeNull();
    expect(pushBox).not.toBeNull();
    if (!holdBox || !pushBox) throw new Error('夹紧和用力按钮必须在视口内');

    const center = (box: { x: number; y: number; width: number; height: number }) => ({
      x: box.x + box.width / 2,
      y: box.y + box.height / 2,
    });
    const holdPoint = center(holdBox);
    const pushPoint = center(pushBox);
    const cdp = await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart', touchPoints: [{ ...holdPoint, id: 1 }],
    });
    await expect(hold).toHaveAttribute('aria-pressed', 'true');

    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart', touchPoints: [{ ...holdPoint, id: 1 }, { ...pushPoint, id: 2 }],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd', touchPoints: [{ ...holdPoint, id: 1 }],
    });
    await expect(hold).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#game-canvas')).toHaveAttribute('aria-label', /肠压 (?!0%)/);
    await assertNoScroll(page);

    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await expect(hold).toHaveAttribute('aria-pressed', 'false');
    await assertNoScroll(page);
    await page.screenshot({ path: 'logs/playwright/mobile-dual-touch.png' });
    await cdp.detach();
  } finally {
    await context.close();
  }
});

test('键盘用力和静音按钮均更新可访问状态', async ({ page }) => {
  await expect(page.getByRole('status')).toHaveAttribute('aria-atomic', 'true');
  await page.keyboard.press('a');
  await expect(page.locator('#game-canvas')).toHaveAttribute('aria-label', /肠压 (?!0%)/);
  const mute = page.getByRole('button', { name: '静音' });
  await expect(mute).toHaveAttribute('aria-pressed', 'false');
  await mute.click();
  await expect(mute).toHaveAttribute('aria-pressed', 'true');
  await mute.click();
  await expect(mute).toHaveAttribute('aria-pressed', 'false');
});

test('不操作最终失败，重开复位整局状态和统计', async ({ page }) => {
  await expect(page.locator('#report')).toBeVisible({ timeout: 35_000 });
  await expect(page.locator('#report')).toHaveAttribute('data-phase', 'lost');
  await expect(page.getByRole('heading', { level: 1 })).not.toBeEmpty();
  await expect(page.locator('#report dl dt')).toHaveText([
    '本局用时', '单次最长', '最大粗细', '最高肠压', '失控事故',
  ]);
  await expect(page.locator('#report dl dd')).toHaveCount(5);
  await expect(page.locator('#retry')).toBeVisible();
  await page.screenshot({ path: 'logs/playwright/desktop-lost.png' });

  await page.getByRole('button', { name: '再来一局' }).click();
  await expect(page.locator('#report')).toBeHidden();
  await expect(page.getByRole('progressbar', { name: /饱腹/ })).toHaveAttribute('aria-valuenow', '0');
  await expect(page.locator('#hold')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#game-canvas')).toHaveAttribute('aria-label', '肠压 0%');
  await assertNoScroll(page);
});
