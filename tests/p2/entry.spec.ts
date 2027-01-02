import { expect, test, type Page } from '@playwright/test';

const entry = new URL('../../dist/index.html', import.meta.url);
const start = Date.UTC(2026, 0, 1);

const levels = [
  ['01', '第一口军粮', /普通关基线/],
  ['02', '板凳弹射', /排出提速/],
  ['03', '半截留着', /初距更近/],
  ['05', '彩虹休假', /晕眩/],
  ['06', '大口优先', /粗大份/],
  ['09', '你先别过来', /抿嘴/],
  ['10', '明天见', /续段/],
  ['15', '深渊加餐', /急爬/],
] as const;

async function release(page: Page, taps: number): Promise<void> {
  await page.keyboard.down('d');
  for (let i = 0; i < taps; i += 1) await page.keyboard.press('a');
  await page.keyboard.up('d');
}

async function openLevel(page: Page, id: string): Promise<void> {
  const url = new URL(entry);
  url.search = `?level=${id}`;
  await page.goto(url.href);
  await expect(page.locator('#level-intro')).toBeVisible();
  await page.locator('#level-intro-start').click();
  await expect(page.locator('#level-intro')).toBeHidden();
}
test('页面内选关入口始终可见，菜单可导航 8 关与两种模式', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(entry.href);
  const menu = page.locator('#level-menu');
  await expect(menu).toBeVisible();
  await expect(page.locator('#level-menu-label')).toHaveText('P1 无尽');
  await menu.click();
  await expect(page.locator('#level-menu-panel')).toBeVisible();
  await expect(page.locator('#level-menu-title')).toHaveText('选择关卡');
  await expect(page.locator('.level-option')).toHaveCount(8);
  for (const [id, name, note] of levels) {
    const option = page.locator(`.level-option[data-level="${id}"]`);
    await expect(option).toContainText(id);
    await expect(option).toContainText(name);
    await expect(option).toContainText(note);
  }
  await expect(page.locator('#mode-endless')).toContainText('P1 无尽');
  await expect(page.locator('#mode-single')).toContainText('P0 单关');
  await page.locator('.level-option[data-level="03"]').click();
  await expect(page).toHaveTitle(/半截留着/);
  await expect(page.locator('#level-menu-label')).toHaveText('03 半截留着');
  await expect(page.locator('#level-intro')).toBeVisible();

  await page.locator('#level-menu').click();
  await page.locator('#mode-single').click();
  await expect(page).toHaveURL(/mode=single/);
  await expect(page.locator('#level-menu-label')).toHaveText('P0 单关');
  await expect(page.locator('#level-intro')).toBeHidden();

  await page.locator('#level-menu').click();
  await page.locator('#mode-endless').click();
  await expect(page).not.toHaveURL(/mode=single|level=/);
  await expect(page.locator('#level-menu-label')).toHaveText('P1 无尽');
});
test('8 关开局说明含关号、名称、目标与变化，关闭后入口显示当前关', async ({ page }) => {
  test.setTimeout(60_000);
  for (const [id, name, note] of levels) {
    const url = new URL(entry);
    url.search = `?level=${id}`;
    await page.goto(url.href);
    const intro = page.locator('#level-intro');
    await expect(intro).toBeVisible();
    await expect(page.locator('#level-intro-id')).toHaveText(`第 ${id} 关`);
    await expect(page.locator('#level-intro-title')).toHaveText(name);
    await expect(page.locator('#level-intro-goal')).toHaveText('目标：被咬前喂饱');
    await expect(page.locator('#level-intro-note')).toContainText(note);
    await page.locator('#level-intro-start').click();
    await expect(intro).toBeHidden();
    await expect(page.locator('#level-menu-label')).toHaveText(`${id} ${name}`);
    await expect(page.locator('#level-menu-label')).toBeVisible();
    await page.screenshot({ path: `logs/playwright/p2-ready-${id}.png` });
  }
});

test('?level=03 开局说明暂停模拟，开始后继续，重试再次显示说明', async ({ page }) => {
  test.setTimeout(60_000);
  const url = new URL(entry);
  url.search = '?level=03';
  await page.clock.install({ time: start });
  await page.clock.pauseAt(start + 10_000);
  await page.goto(url.href);
  await expect(page.locator('#game-canvas')).toBeVisible();
  await expect(page).toHaveTitle(/半截留着/);
  const intro = page.locator('#level-intro');
  await expect(intro).toBeVisible();
  await expect(page.locator('#level-intro-id')).toHaveText('第 03 关');
  await expect(page.locator('#level-intro-title')).toHaveText('半截留着');
  await expect(page.locator('#level-intro-goal')).toHaveText('目标：被咬前喂饱');
  await expect(page.locator('#level-intro-note')).toContainText('初距更近');
  await expect(page.locator('#game-canvas')).toHaveAccessibleName('肠压 0%');
  await page.clock.runFor(16_000);
  await expect(intro).toBeVisible();
  await expect(page.locator('#report')).toBeHidden();
  await expect(page.locator('#game-canvas')).toHaveAccessibleName('肠压 0%');
  await page.locator('#level-intro-start').click();
  await expect(intro).toBeHidden();
  await expect(page.locator('#level-menu-label')).toHaveText('03 半截留着');
  await page.clock.runFor(16_000);
  const report = page.locator('#report');
  await expect(report).toBeVisible();
  await expect(page.locator('#dispatch-title')).toContainText('第 03 关');
  await expect(page.locator('#dispatch-title')).toContainText('半截留着');
  await expect(page.locator('#level-note')).toContainText('初距更近');

  await page.locator('#retry').click();
  await expect(report).toBeHidden();
  await expect(intro).toBeVisible();
  await expect(page.locator('#level-intro-id')).toHaveText('第 03 关');
  await expect(page.locator('#level-intro-title')).toHaveText('半截留着');
  await expect(page.locator('#level-intro-note')).toContainText('初距更近');
  await page.locator('#level-intro-start').click();
  await expect(intro).toBeHidden();
  await page.clock.runFor(16_000);
  await expect(report).toBeVisible();
  await expect(page.locator('#dispatch-title')).toContainText('半截留着');
});
test('说明显示期间首次按夹紧立即解除并保留输入', async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const url = new URL(entry);
  url.search = '?level=02';
  await page.clock.install({ time: start });
  await page.clock.pauseAt(start + 10_000);
  await page.goto(url.href);
  const intro = page.locator('#level-intro');
  await expect(intro).toBeVisible();

  await page.keyboard.down('d');
  await expect(intro).toBeHidden();
  await page.clock.runFor(16);
  await expect(page.locator('#hold')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('a');
  await page.clock.runFor(16);
  await expect(page.locator('#game-canvas')).toHaveAccessibleName(/肠压 [1-9]\d*%/);
  await page.keyboard.up('d');
  expect(errors).toEqual([]);
});

test('?level=02 默认启用呼吸拍提示与开关，静音仍可游玩', async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.clock.install({ time: start });
  await page.clock.pauseAt(start + 10_000);
  await openLevel(page, '02');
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
  await page.clock.install({ time: start });
  await page.clock.pauseAt(start + 10_000);
  await openLevel(page, '02');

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
for (const [name, search, label] of [
  ['P0 单关', '?mode=single', 'P0 单关'],
  ['P1 无尽', '', 'P1 无尽'],
] as const) {
  test(`${name}不显示节奏与开局说明，保持原有时序`, async ({ page }) => {
    test.setTimeout(60_000);
    const url = new URL(entry);
    url.search = search;
    await page.clock.install({ time: start });
    await page.clock.pauseAt(start + 10_000);
    await page.goto(url.href);
    await expect(page.locator('#game-canvas')).toBeVisible();
    await expect(page.locator('#level-menu-label')).toHaveText(label);
    await expect(page.locator('#level-intro')).toBeHidden();
    await expect(page.locator('#rhythm-toggle')).toBeHidden();
    await expect(page.locator('#beat')).toBeHidden();
    await page.clock.runFor(25_000);
    await expect(page.locator('#report')).toBeVisible();
  });
}
for (const id of ['05', '09', '10', '15']) {
  test(`关卡 ${id} 能加载、投喂并绘制变化状态`, async ({ page }) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.install({ time: start });
    await page.clock.pauseAt(start + 10_000);
    await openLevel(page, id);
    await page.clock.runFor(32);
    await release(page, 8);
    await page.clock.runFor(2_600);
    await page.screenshot({ path: `logs/playwright/p2-level-${id}.png` });
    expect(errors).toEqual([]);
  });
}

test('手机竖屏下选关、开局说明与主操作按钮互不遮挡', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const url = new URL(entry);
  url.search = '?level=05';
  await page.clock.install({ time: start });
  await page.clock.pauseAt(start + 10_000);
  await page.goto(url.href);
  const intro = page.locator('#level-intro');
  await expect(intro).toBeVisible();
  await page.screenshot({ path: 'logs/playwright/p2-mobile-intro.png' });
  const introBox = (await intro.boundingBox())!;
  const deckBox = (await page.locator('.deck').boundingBox())!;
  expect(introBox.y + introBox.height).toBeLessThanOrEqual(deckBox.y + 1);
  await expect(page.locator('#push')).toBeVisible();
  await expect(page.locator('#hold')).toBeVisible();
  const cardBox = (await page.locator('.level-intro-card').boundingBox())!;
  expect(cardBox.x).toBeGreaterThanOrEqual(0);
  expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(390);
  for (const selector of ['#level-intro-title', '#level-intro-goal', '#level-intro-note']) {
    const overflow = await page.locator(selector).evaluate(el => el.scrollWidth - el.clientWidth);
    expect(overflow, `${selector} 不横向溢出`).toBeLessThanOrEqual(1);
  }

  await page.locator('#level-intro-start').click();
  await expect(intro).toBeHidden();
  await page.screenshot({ path: 'logs/playwright/p2-mobile-hud.png' });
  const canvasBox = (await page.locator('#game-canvas').boundingBox())!;
  const menuBox = (await page.locator('#level-menu').boundingBox())!;
  const pushBox = (await page.locator('#push').boundingBox())!;
  const holdBox = (await page.locator('#hold').boundingBox())!;
  expect(menuBox.y).toBeGreaterThanOrEqual(canvasBox.y + canvasBox.height - 1);
  expect(menuBox.y + menuBox.height).toBeLessThanOrEqual(Math.min(pushBox.y, holdBox.y) + 1);
  const labelOverflow = await page.locator('#level-menu-label').evaluate(el => el.scrollWidth - el.clientWidth);
  expect(labelOverflow).toBeLessThanOrEqual(1);

  await page.locator('#level-menu').click();
  const panel = page.locator('#level-menu-panel');
  await expect(panel).toBeVisible();
  await expect(panel).toHaveAttribute('role', 'dialog');
  await expect(panel).toHaveAttribute('aria-modal', 'true');
  await page.screenshot({ path: 'logs/playwright/p2-mobile-menu.png' });
  const cardOverflow = await page.locator('.level-menu-card').evaluate(el => el.scrollWidth - el.clientWidth);
  expect(cardOverflow).toBeLessThanOrEqual(1);
  const optionOverflow = await page.locator('.level-option').evaluateAll(
    els => els.map(el => el.scrollWidth - el.clientWidth),
  );
  expect(Math.max(...optionOverflow)).toBeLessThanOrEqual(1);
  const optionsBox = await page.locator('.level-menu-options').evaluate(el => ({
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
  }));
  expect(optionsBox.scrollHeight).toBeLessThanOrEqual(optionsBox.clientHeight + 1);
  const modesBox = (await page.locator('.level-menu-modes').boundingBox())!;
  const optionsRect = (await page.locator('.level-menu-options').boundingBox())!;
  expect(modesBox.y).toBeGreaterThanOrEqual(optionsRect.y + optionsRect.height - 1);
});
