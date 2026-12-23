import { expect, test as base, type Page } from '@playwright/test';

const entry = new URL('../dist/index.html', import.meta.url).href;

export const mobile = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
};

export const test = base.extend<{ game: Page; single: boolean }>({
  single: [false, { option: true }],
  game: async ({ page, single }, use) => {
    const url = single ? `${entry}?mode=single` : entry;
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {
      const resource = request.url();
      if (resource !== url && /^(file|https?):/.test(resource)) errors.push(`依赖外部资源：${resource}`);
    });
    await page.goto(url);
    await expect(page.locator('canvas#game-canvas')).toBeVisible();
    await use(page);
    expect(errors).toEqual([]);
  },
});

export async function assertNoScroll(page: Page): Promise<void> {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('测试必须设置视口');
  const bounds = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    height: document.documentElement.scrollHeight,
    x: window.scrollX,
    y: window.scrollY,
  }));
  expect(bounds).toEqual({ ...viewport, x: 0, y: 0 });
}
