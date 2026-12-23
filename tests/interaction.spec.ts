import { expect, type Locator, type Page } from '@playwright/test';
import { assertNoScroll, mobile, test } from './offline';

test.use(mobile);

async function touchPoint(button: Locator, id: number) {
  await expect(button).toBeInViewport({ ratio: 0.99 });
  const box = await button.boundingBox();
  if (!box) throw new Error(`无法定位触点 ${id}`);
  return { id, x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function pressure(game: Page): Promise<number> {
  const label = await game.locator('#game-canvas').getAttribute('aria-label');
  const match = label?.match(/^肠压 (\d+)%$/);
  if (!match) throw new Error(`无法读取肠压：${label}`);
  return Number(match[1]);
}

async function thumbs(game: Page) {
  const right = await touchPoint(game.locator('#hold'), 1);
  const left = await touchPoint(game.locator('#push'), 2);
  expect(left.x).toBeLessThan(right.x);
  const cdp = await game.context().newCDPSession(game);
  const send = (type: 'touchStart' | 'touchEnd' | 'touchCancel', ...touchPoints: typeof left[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  return {
    hold: () => send('touchStart', right),
    push: () => send('touchStart', right, left),
    // Chromium 的部分抬指传离开的触点，空数组会结束全部触点。
    liftLeft: () => send('touchEnd', left),
    liftRight: () => send('touchEnd', right),
    cancel: () => send('touchCancel'),
    detach: () => cdp.detach(),
  };
}

test('手机双指可独立蓄压和夹紧，触摸取消后解除夹紧', async ({ game }) => {
  const hold = game.locator('#hold');
  const push = game.locator('#push');
  const fingers = await thumbs(game);
  try {
    await fingers.hold();
    await expect(hold).toHaveAttribute('aria-pressed', 'true');
    await fingers.push();
    await expect(push).toHaveAttribute('data-down', '');
    await expect.poll(() => pressure(game)).toBeGreaterThan(0);
    await game.screenshot({ path: 'logs/playwright/mobile-dual-touch.png' });
    await fingers.liftLeft();
    await expect(push).not.toHaveAttribute('data-down');
    await expect(hold).toHaveAttribute('aria-pressed', 'true');
    const first = await pressure(game);
    expect(first).toBeGreaterThan(0);
    await assertNoScroll(game);

    await fingers.push();
    await expect.poll(() => pressure(game)).toBeGreaterThan(first);
    await fingers.cancel();
    await expect(push).not.toHaveAttribute('data-down');
    await expect(hold).toHaveAttribute('aria-pressed', 'false');
    await assertNoScroll(game);
  } finally {
    await fingers.detach();
  }
});

test('键盘用力和静音按钮均更新可访问状态', async ({ game }) => {
  await expect(game.getByRole('status')).toHaveAttribute('aria-atomic', 'true');
  const hold = game.locator('#hold');
  await game.keyboard.down('d');
  await expect(hold).toHaveAttribute('aria-pressed', 'true');
  await game.keyboard.press('a');
  await expect.poll(() => pressure(game)).toBeGreaterThan(0);
  await game.keyboard.up('d');
  await expect(hold).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => pressure(game)).toBe(0);

  const mute = game.locator('#mute');
  await expect(mute).toHaveRole('button');
  await expect(mute).toHaveAccessibleName('静音');
  await expect(mute).toHaveAttribute('aria-pressed', 'false');
  await mute.click();
  await expect(mute).toHaveAccessibleName('取消静音');
  await expect(mute).toHaveAttribute('aria-pressed', 'true');
  await mute.click();
  await expect(mute).toHaveAccessibleName('静音');
  await expect(mute).toHaveAttribute('aria-pressed', 'false');
});

async function checkMuteClearance(game: Page, state: string) {
  const mute = game.locator('#mute');
  await expect(mute).toBeFocused();
  await expect(mute).toHaveCSS('outline-style', 'solid');
  await game.screenshot({ path: `logs/playwright/narrow-${state}.png` });
  const { size, clear } = await mute.evaluate(button => {
    const box = button.getBoundingClientRect();
    const style = getComputedStyle(button);
    const edge = parseFloat(style.outlineOffset) + parseFloat(style.outlineWidth);
    const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas')!;
    const bounds = canvas.getBoundingClientRect();
    const scale = canvas.width / bounds.width;
    // 焦点框下方及外围 4 CSS px 应只有电台底色，不能盖住画布文字。
    const left = Math.floor((box.left - bounds.left - edge - 4) * scale);
    const bottom = Math.ceil((box.bottom - bounds.top + edge + 4) * scale);
    const { data } = canvas.getContext('2d')!.getImageData(left, 0, canvas.width - left, bottom);
    // 同色矩形在亚像素边缘叠绘时，单个通道可能有 1 级舍入差异。
    const clear = data.every((value, i) => Math.abs(value - data[i % 4]) <= 1);
    return { size: Math.min(box.width, box.height), clear };
  });
  expect(size).toBeGreaterThanOrEqual(42);
  expect.soft(clear, `${state}：静音焦点框与状态文字应有 4px 空隙`).toBe(true);
}

test('静音下停点后压力继续上涨，强喷锁定结束后恢复夹紧', async ({ game }) => {
  const hold = game.locator('#hold');
  const mute = game.locator('#mute');
  await mute.click();
  await expect(mute).toHaveAttribute('aria-pressed', 'true');
  await expect(mute).toHaveAccessibleName('取消静音');

  await game.keyboard.down('d');
  await expect(hold).toHaveAttribute('aria-pressed', 'true');
  for (let tap = 0; tap < 8; tap += 1) await game.keyboard.press('a');
  await expect.poll(() => pressure(game)).toBeGreaterThanOrEqual(60);
  await game.screenshot({ path: 'logs/playwright/mobile-pressure.png' });

  const stoppedAt = await pressure(game);
  await expect(game.getByRole('status')).toContainText('肠压正在自动上升');
  await game.setViewportSize({ width: 320, height: 568 });
  await mute.focus();
  await checkMuteClearance(game, 'pressure');
  await expect.poll(() => pressure(game), { timeout: 2000 }).toBeGreaterThan(stoppedAt);
  await expect(game.getByRole('status')).toContainText('即将失控');
  await checkMuteClearance(game, 'warning');
  await expect(game.getByRole('status')).toContainText('强制喷射', { timeout: 12_000 });
  await expect(hold).toHaveAttribute('aria-pressed', 'false');
  await expect(hold).toHaveAttribute('aria-disabled', 'true');
  await game.keyboard.up('d');
  await checkMuteClearance(game, 'locked');

  await expect(hold).toHaveAttribute('aria-disabled', 'false', { timeout: 5_000 });
  await game.keyboard.down('d');
  await expect(hold).toHaveAttribute('aria-pressed', 'true');
  await game.keyboard.up('d');
  await expect(hold).toHaveAttribute('aria-pressed', 'false');
  await expect(mute).toHaveAttribute('aria-pressed', 'true');
  await assertNoScroll(game);
  await game.setViewportSize(mobile.viewport);
  await assertNoScroll(game);
});

test('不操作最终失败，重开复位整局状态和统计', async ({ game }) => {
  test.setTimeout(60_000);
  const report = game.locator('#report');
  const hold = game.locator('#hold');
  const push = game.locator('#push');
  const gauge = game.getByRole('progressbar', { name: /饱腹/ });
  await expect(report).toBeHidden();
  await expect(report).toBeVisible({ timeout: 45_000 });
  await expect(report).toHaveAttribute('data-phase', 'lost');
  await expect(report.getByRole('heading', { level: 1 })).not.toBeEmpty();
  await expect(report.locator('dl dt')).toHaveText([
    '本局用时', '单次最长', '最大粗细', '最高肠压', '失控事故',
  ]);
  await expect(report.locator('dl dd')).toHaveText([
    /^[1-9]\d*(\.\d+)? 秒$/, '0.0 厘米', '0.0 厘米', '0%', '0 次',
  ]);
  await expect(hold).toBeDisabled();
  await expect(push).toBeDisabled();
  const retry = game.locator('#retry');
  await expect(retry).toBeVisible();
  await expect(retry).toHaveAccessibleName('再来一局');
  await game.screenshot({ path: 'logs/playwright/mobile-lost.png' });

  await retry.tap();
  await expect(report).toBeHidden();
  await expect(gauge).toHaveAttribute('aria-valuenow', '0');
  await expect(hold).toBeEnabled();
  await expect(push).toBeEnabled();
  await expect(hold).toHaveAttribute('aria-pressed', 'false');
  await expect(game.locator('#game-canvas')).toHaveAttribute('aria-label', '肠压 0%');
  await push.tap();
  await expect(gauge).toHaveAttribute('aria-valuenow', /^[1-9]\d?$/);
  await assertNoScroll(game);
});
