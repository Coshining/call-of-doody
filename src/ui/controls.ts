import type { Action } from '../game';

type Source = number | string;

export function bindControls(
  push: HTMLButtonElement,
  hold: HTMLButtonElement,
  send: (action: Action, occurredAt?: number) => void,
) {
  const pushing = new Set<Source>();
  const holding = new Set<Source>();
  const keyboardClicks = new Set<HTMLButtonElement>();

  function down(source: Source, button: HTMLButtonElement, occurredAt?: number): void {
    if (button.disabled || pushing.has(source) || holding.has(source)) return;
    if (button === push) {
      pushing.add(source);
      push.toggleAttribute('data-down', true);
      send('push', occurredAt);
    } else if (hold.getAttribute('aria-disabled') !== 'true') {
      holding.add(source);
      if (holding.size === 1) send('hold');
    }
  }

  function up(source: Source, cancelled: boolean): void {
    if (pushing.delete(source)) push.toggleAttribute('data-down', pushing.size > 0);
    if (!holding.delete(source)) return;
    if (cancelled) {
      const active = [...holding];
      holding.clear();
      for (const id of active) {
        if (typeof id === 'number' && hold.hasPointerCapture(id)) hold.releasePointerCapture(id);
      }
      send('cancel');
    } else if (!holding.size) send('release');
  }

  function clear(button: HTMLButtonElement, sources: Set<Source>): void {
    const active = [...sources];
    sources.clear();
    for (const id of active) {
      if (typeof id === 'number' && button.hasPointerCapture(id)) button.releasePointerCapture(id);
    }
  }

  for (const button of [push, hold]) {
    button.addEventListener('contextmenu', event => event.preventDefault());
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0 || button.disabled) return;
      event.preventDefault();
      try {
        button.setPointerCapture(event.pointerId);
      } catch {
        // 触点已离开或宿主不支持捕获时，仍通过窗口收尾。
      }
      down(event.pointerId, button, event.timeStamp);
    });
    button.addEventListener('lostpointercapture', event => up(event.pointerId, true));
    button.addEventListener('click', event => {
      // 屏幕阅读器的虚拟点击不产生 pointerdown，夹紧改为两次激活。
      if (event.detail !== 0 || keyboardClicks.delete(button)) return;
      if (button === push) send('push', performance.now());
      else if (holding.has('virtual')) up('virtual', false);
      else down('virtual', hold);
    });
  }

  window.addEventListener('pointerup', event => up(event.pointerId, false), true);
  window.addEventListener('pointercancel', event => up(event.pointerId, true), true);
  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const key = event.code;
    let button: HTMLButtonElement;
    if (key === 'KeyA') button = push;
    else if (key === 'KeyD') button = hold;
    else if ((key === 'Space' || key === 'Enter') && event.target instanceof HTMLButtonElement && (event.target === push || event.target === hold)) {
      button = event.target;
      keyboardClicks.add(button);
    } else return;
    event.preventDefault();
    if (!event.repeat) down(key, button, event.timeStamp);
  });
  window.addEventListener('keyup', event => {
    up(event.code, false);
    if (event.code === 'Space' || event.code === 'Enter') keyboardClicks.clear();
  });

  return {
    cancel() {
      clear(push, pushing);
      push.removeAttribute('data-down');
      const hadHold = holding.size > 0;
      clear(hold, holding);
      if (hadHold) send('cancel');
    },
    lockHold(locked: boolean) {
      // 喷射前的触点不能跨过锁定期，再次夹紧必须重新按下。
      hold.setAttribute('aria-disabled', String(locked));
      if (locked) {
        clear(hold, holding);
        hold.setAttribute('aria-pressed', 'false');
      }
    },
  };
}
