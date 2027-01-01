import type { RunSummary } from '../../game/statistics';
import { hasAnyRecord } from '../../records/compare';
import { type PersonalBest, type RecordFlags } from '../../records/model';

function sessionTitle(summary: RunSummary): string {
  if (summary.mode === 'endless') return `本次喂饱 ${summary.fed} 只`;
  return summary.phase === 'won' ? '任务成功' : '任务失败';
}

function bestLines(summary: RunSummary, best: PersonalBest, flags: RecordFlags): string[] {
  const lines: string[] = [];
  if (summary.mode === 'endless' && best.fed !== undefined) {
    lines.push(`最高喂饱 ${best.fed} 只${flags.fed ? ' · 新纪录' : ''}`);
  } else if (summary.mode === 'single' && best.fastestElapsed !== undefined) {
    lines.push(`最快成功 ${best.fastestElapsed.toFixed(1)} 秒${flags.fastest ? ' · 新纪录' : ''}`);
  }
  lines.push(`单次最长 ${best.longest.toFixed(1)} 厘米${flags.longest ? ' · 新纪录' : ''}`);
  lines.push(`最大直径 ${best.widest.toFixed(1)} 厘米${flags.widest ? ' · 新纪录' : ''}`);
  lines.push(`极限主动释放 ${best.bestActiveRelease}%${flags.activeRelease ? ' · 新纪录' : ''}`);
  return lines;
}

export function renderPersonalBest(
  element: HTMLElement,
  summary: RunSummary,
  best: PersonalBest,
  flags: RecordFlags,
  persisted: boolean,
  eligible: boolean,
): void {
  const lines = bestLines(summary, best, flags);
  if (!eligible || !lines.length || !hasAnyRecord(best)) {
    element.hidden = true;
    element.textContent = '';
    return;
  }
  element.hidden = false;
  element.textContent = lines.join('｜') + (persisted ? '' : '（仅本次会话）');
}

export function reportText(summary: RunSummary, best: PersonalBest, flags: RecordFlags, eligible = true): string {
  const recordLines = eligible && hasAnyRecord(best) ? bestLines(summary, best, flags) : [];
  return [
    '《屎命召唤》人类存亡战报',
    sessionTitle(summary),
    `本局用时 ${summary.elapsed.toFixed(1)} 秒｜单次最长 ${summary.longest.toFixed(1)} 厘米｜最大直径 ${summary.widest.toFixed(1)} 厘米`,
    `最高肠压 ${summary.peak}%｜失控 ${summary.accidents} 次`,
    ...recordLines,
  ].join('\n');
}

export async function shareReport(text: string): Promise<'copied' | 'shared' | 'downloaded' | 'failed'> {
  const shareData = { title: '屎命召唤战报', text };
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share(shareData);
      return 'shared';
    } catch {
      // 取消分享不是失败，继续走复制降级。
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return 'copied';
    } catch {
      // 继续尝试下载。
    }
  }
  try {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = '屎命召唤战报.txt';
    anchor.click();
    URL.revokeObjectURL(url);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}
