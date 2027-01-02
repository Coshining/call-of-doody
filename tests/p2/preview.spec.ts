import { expect, test, type Locator } from '@playwright/test';

const entry = new URL('../../dist/index.html', import.meta.url);
const ids = ['01', '02', '03', '05', '06', '09', '10', '15'] as const;

interface CanvasStats {
  width: number;
  height: number;
  opaque: number;
  paper: number;
  ink: number;
  colors: number;
  hash: string;
}

async function canvasStats(canvas: Locator): Promise<CanvasStats> {
  return canvas.evaluate((element: HTMLCanvasElement): CanvasStats => {
    const context = element.getContext('2d')!;
    const { data } = context.getImageData(0, 0, element.width, element.height);
    let opaque = 0;
    let paper = 0;
    let ink = 0;
    let hash = 2166136261;
    const colors = new Set<number>();
    for (let index = 0; index < data.length; index += 4) {
      const red = data[index];
      const green = data[index + 1];
      const blue = data[index + 2];
      const alpha = data[index + 3];
      if (alpha === 255) opaque += 1;
      if (alpha === 255 && red > 235 && green > 230 && blue > 190) paper += 1;
      if (alpha === 255 && red < 80 && green < 70 && blue < 70) ink += 1;
      const color = (red << 16) | (green << 8) | blue;
      colors.add(color);
      hash ^= color;
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return {
      width: element.width,
      height: element.height,
      opaque,
      paper,
      ink,
      colors: colors.size,
      hash: hash.toString(16),
    };
  });
}

test('8 关开场动画都在 280×150 画布内绘制并输出截图', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });

  for (const id of ids) {
    const url = new URL(entry);
    url.search = `?level=${id}`;
    await page.goto(url.href);

    const canvas = page.locator('#level-preview');
    await expect(canvas).toBeVisible();
    await expect(canvas).toHaveAttribute('aria-hidden', 'true');
    await expect(canvas).toHaveAttribute('width', '280');
    await expect(canvas).toHaveAttribute('height', '150');

    const box = await canvas.boundingBox();
    const start = await page.locator('#level-intro-start').boundingBox();
    expect(box, `关卡 ${id} 画布应有布局尺寸`).not.toBeNull();
    expect(start, `关卡 ${id} 开始按钮应可见`).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(278);
    expect(box!.width).toBeLessThanOrEqual(284);
    expect(box!.height).toBeGreaterThanOrEqual(147);
    expect(box!.height).toBeLessThanOrEqual(155);
    expect(box!.y + box!.height).toBeLessThanOrEqual(start!.y + 1);

    const stats = await canvasStats(canvas);
    expect(stats.width).toBe(280);
    expect(stats.height).toBe(150);
    expect(stats.opaque, `关卡 ${id} 画布不应空白`).toBeGreaterThan(40_000);
    expect(stats.paper, `关卡 ${id} 应保留纸面底色`).toBeGreaterThan(20_000);
    expect(stats.ink, `关卡 ${id} 应有墨线内容`).toBeGreaterThan(300);
    expect(stats.colors, `关卡 ${id} 应有可辨认的彩色元素`).toBeGreaterThanOrEqual(4);
    expect(stats.hash, `关卡 ${id} 像素哈希不应为空`).not.toBe('0');

    await page.screenshot({ path: `logs/playwright/p2-preview-${id}.png` });
  }
});

test('减少动态时 8 关保留可读关键帧且不持续变化', async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });

  for (const id of ids) {
    const url = new URL(entry);
    url.search = `?level=${id}`;
    await page.goto(url.href);
    const canvas = page.locator('#level-preview');
    await expect(canvas).toBeVisible();

    const first = await canvasStats(canvas);
    await page.waitForTimeout(80);
    const second = await canvasStats(canvas);
    expect(first.opaque, `关卡 ${id} 减少动态仍保留画面`).toBeGreaterThan(40_000);
    expect(first.ink, `关卡 ${id} 减少动态仍保留关键图形`).toBeGreaterThan(300);
    expect(second.hash, `关卡 ${id} 减少动态应保持静止`).toBe(first.hash);
  }
});
