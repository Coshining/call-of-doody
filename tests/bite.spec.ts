import { expect, type Page } from '@playwright/test';
import { PARAMETERS } from '../src/game';
import { mobile, test } from './offline';

const frameMs = 16;
const approachMs = 1000 / PARAMETERS.monsterSpeed;
const peakMs = 160;

test.use({
  ...mobile,
  reducedMotion: 'no-preference',
  page: async ({ page }, use) => {
    const start = Date.UTC(2026, 0, 1);
    await page.clock.install({ time: start });
    await page.clock.pauseAt(start + 10_000);
    await use(page);
  },
});

async function screenshot(game: Page, name: string): Promise<void> {
  await game.screenshot({ path: `logs/playwright/mobile-bite-${name}.png` });
}

async function sample(game: Page) {
  return game.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas')!;
    const grid = document.createElement('canvas');
    grid.width = 342;
    grid.height = 480;
    const ctx = grid.getContext('2d')!;
    ctx.drawImage(canvas, 0, 0, grid.width, grid.height);
    const { data } = ctx.getImageData(0, 0, grid.width, grid.height);

    // 嘴内两侧的深酒红，避开会伸缩的舌头、牙齿和冲击线。
    let left = grid.width;
    let right = 0;
    let top = grid.height;
    const ink = Array<number>(grid.height).fill(0);
    for (let y = 125; y < 405; y++) {
      let wine = 0;
      for (let x = 81; x < 261; x++) {
        const i = (y * grid.width + x) * 4;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        if (Math.abs(r - 69) < 12 && Math.abs(g - 25) < 12 && Math.abs(b - 52) < 12) {
          left = Math.min(left, x);
          right = Math.max(right, x + 1);
          wine++;
        }
        if (x >= 163 && x < 179 && r < 85 && g < 65 && b < 85) ink[y]++;
      }
      if (wine >= 6) top = Math.min(top, y);
    }
    if (right - left < 60 || top === grid.height) throw new Error('未定位到张开的嘴');
    return { x: (left + right) / 2, top, ink, lost: document.querySelector<HTMLButtonElement>('#hold')!.disabled };
  });
}

test('空腹逼近直到上唇贴住出口，失败首帧立即向上扑咬', async ({ game }) => {
  test.setTimeout(90_000);
  await game.clock.runFor(32);
  const start = await sample(game);
  // 以远景中出口下沿的墨线为基准，近景贴合时两条描边会连在一起。
  const outlet = start.ink.findIndex((count, y) => y >= 180 && count >= 12);
  expect(outlet).toBeGreaterThan(180);
  expect(outlet).toBeLessThan(190);
  const edge = start.ink.findIndex((count, y) => y > outlet && count < 12);
  expect(Math.abs(edge - 190)).toBeLessThanOrEqual(2);

  const halfMs = Math.floor(approachMs / 2);
  await game.clock.runFor(halfMs);
  const middle = await sample(game);
  await game.clock.runFor(halfMs - 2_000);
  const near = await sample(game);
  // 预计接触前 8 帧转为逐帧观察，留出首帧和固定模拟步的取整余量。
  await game.clock.runFor(2_000 - 8 * frameMs);
  await screenshot(game, 'near');
  let contact = await sample(game);
  expect(contact.lost).toBe(false);

  // 不以战报出现为零点：禁用夹紧的那一帧已画完第一步冲击。
  let first = contact;
  for (let i = 0; i < 24 && !first.lost; i++) {
    contact = first;
    await game.clock.runFor(frameMs);
    first = await sample(game);
  }
  expect(first.lost, '未捕获失败首帧').toBe(true);
  const attack = [first];
  for (let ms = 2 * frameMs; ms <= 240; ms += frameMs) {
    await game.clock.runFor(frameMs);
    attack.push(await sample(game));
    if (ms === 64) await screenshot(game, 'rush');
    if (ms === peakMs) await screenshot(game, 'peak');
    if (ms === 240) await screenshot(game, 'snap');
  }
  await expect(game.locator('#report')).toBeHidden();
  await game.clock.runFor(400);
  await expect(game.locator('#report')).toHaveAttribute('data-phase', 'lost');

  expect(start.top - middle.top).toBeGreaterThan(45);
  expect(middle.top - near.top).toBeGreaterThan(35);
  expect(near.top - contact.top, '最后两秒嘴仍应逼近').toBeGreaterThan(6);
  expect(contact.top, '接触之前嘴内色块不应盖过出口').toBeGreaterThanOrEqual(edge);
  expect(contact.top - edge, '嘴内色块应紧邻出口').toBeLessThanOrEqual(10);
  for (let y = edge; y <= contact.top; y++) {
    expect(contact.ink[y], `出口与上唇之间第 ${y} 行露空`).toBeGreaterThanOrEqual(10);
  }
  for (const frame of [start, middle, near, contact, ...attack]) {
    expect(Math.abs(frame.x - 171), '嘴应对准出口中轴').toBeLessThanOrEqual(3);
  }
  expect(contact.top - first.top, '失败首帧必须已经上冲').toBeGreaterThanOrEqual(3);
  let highest = contact.top;
  for (const [index, frame] of attack.entries()) {
    highest = Math.min(highest, frame.top);
    expect(frame.top - highest, `${(index + 1) * frameMs}ms 嘴向下退`).toBeLessThanOrEqual(2);
  }
  expect(contact.top - attack[peakMs / frameMs - 1].top, '160ms 内应明显上扑').toBeGreaterThan(30);
});

test('怪物逼近至约四分之一口距时仍能接住大份', async ({ game }) => {
  test.setTimeout(90_000);
  const gauge = game.getByRole('progressbar', { name: /饱腹/ });
  await game.clock.runFor(Math.floor(approachMs * 0.75));
  await game.keyboard.down('d');
  for (let tap = 0; tap < 10; tap++) await game.keyboard.press('a');
  await game.clock.runFor(32);
  await expect(game.locator('#game-canvas')).toHaveAccessibleName(/^肠压 8[0-2]%$/);
  await expect(gauge).toHaveAttribute('aria-valuenow', '0');
  await game.keyboard.up('d');
  await game.clock.runFor(320);
  await screenshot(game, 'feed');
  await expect(gauge).toHaveAttribute('aria-valuenow', /^[1-9]\d?$/);
  await expect(game.locator('#report')).toBeHidden();
});
