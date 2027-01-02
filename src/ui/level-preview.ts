import { reducedMotion } from '../art/impact';
import { drawLevelIntro } from '../art/levels/intro';

export interface LevelPreviewView {
  start(levelId: string): void;
  stop(): void;
}

const width = 280;
const height = 150;

export function createLevelPreview(canvas: HTMLCanvasElement): LevelPreviewView {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('无法创建开场预览画布。');
  const pen: CanvasRenderingContext2D = context;

  let frameId = 0;
  let levelId: string | undefined;
  let running = false;

  function paint(now: number): void {
    if (!running || !levelId) return;
    const reduced = reducedMotion();
    pen.clearRect(0, 0, width, height);
    drawLevelIntro(pen, levelId, reduced ? 0 : now / 1000, reduced);
  }

  function tick(now: number): void {
    if (!running) return;
    paint(now);
    frameId = requestAnimationFrame(tick);
  }

  function start(id: string): void {
    stop();
    levelId = id;
    running = true;
    paint(performance.now());
    frameId = requestAnimationFrame(tick);
  }

  function stop(): void {
    running = false;
    levelId = undefined;
    if (frameId) cancelAnimationFrame(frameId);
    frameId = 0;
    pen.clearRect(0, 0, width, height);
  }

  return { start, stop };
}
