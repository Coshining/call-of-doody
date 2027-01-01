import type { RunSummary } from '../../game/statistics';

export interface ReportElements {
  report: HTMLElement;
  resultTitle: HTMLElement;
  reason: HTMLElement;
  elapsed: HTMLElement;
  longest: HTMLElement;
  widest: HTMLElement;
  peak: HTMLElement;
  accidents: HTMLElement;
}

export function renderReport(summary: RunSummary, elements: ReportElements): void {
  elements.report.hidden = false;
  elements.report.dataset.phase = summary.phase;
  elements.report.dataset.mode = summary.mode;

  if (summary.mode === 'endless') {
    elements.resultTitle.textContent = `喂饱 ${summary.fed} 只`;
    elements.reason.textContent = `被咬了！第 ${summary.fed + 1} 只饱腹 ${summary.fullness}%`;
  } else {
    elements.resultTitle.textContent = summary.phase === 'won' ? '任务成功' : '任务失败';
    elements.reason.textContent = summary.phase === 'won'
      ? '怪物吃饱了，地球保住了！'
      : '怪物没吃饱，你被咬了！';
  }

  elements.elapsed.textContent = `${summary.elapsed.toFixed(1)} 秒`;
  elements.longest.textContent = `${summary.longest.toFixed(1)} 厘米`;
  elements.widest.textContent = `${summary.widest.toFixed(1)} 厘米`;
  elements.peak.textContent = `${summary.peak}%`;
  elements.accidents.textContent = `${summary.accidents} 次`;
}
