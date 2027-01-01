import {
  beginRhythmSession, comboFlashActive, createRhythmState, judgePush, phaseAt,
  resetRhythmOnResume, type RhythmState,
} from '../game';
import { HeartOff, HeartPulse, createElement } from 'lucide';

const comboFlashMs = 260;

export interface RhythmView {
  pushMultiplier(occurredAt?: number): number;
  update(playing: boolean): void;
  beginSession(): void;
  resetOnResume(): void;
}

export function createRhythmView(
  toggle: HTMLButtonElement,
  beat: HTMLSpanElement,
  available: boolean,
): RhythmView {
  const state: RhythmState = createRhythmState(available, performance.now());
  let comboUntilMs = 0;

  function clearCombo(): void {
    if (comboUntilMs === 0 && !beat.hasAttribute('data-combo')) return;
    comboUntilMs = 0;
    beat.removeAttribute('data-combo');
  }

  function flashCombo(): void {
    comboUntilMs = performance.now() + comboFlashMs;
    beat.setAttribute('data-combo', '');
  }

  function render(): void {
    toggle.replaceChildren(createElement(state.enabled ? HeartPulse : HeartOff));
    toggle.title = state.enabled ? '关闭节奏奖励' : '开启节奏奖励';
    toggle.setAttribute('aria-label', toggle.title);
    toggle.setAttribute('aria-pressed', String(state.enabled));
    beat.hidden = !state.enabled;
    if (!state.enabled) {
      beat.style.setProperty('--beat', '0');
      clearCombo();
    }
  }

  function pushMultiplier(occurredAt?: number): number {
    if (!state.enabled) return 1;
    const judgement = judgePush(state, occurredAt ?? performance.now());
    if (comboFlashActive(judgement)) flashCombo();
    else if (judgement.verdict === 'miss') clearCombo();
    return judgement.multiplier;
  }

  function update(playing: boolean): void {
    if (comboUntilMs > 0 && performance.now() >= comboUntilMs) clearCombo();
    if (!state.enabled || document.hidden || !playing) {
      beat.style.setProperty('--beat', '0');
      clearCombo();
      return;
    }
    const phase = phaseAt(state, performance.now());
    const distance = Math.min(phase, 1 - phase);
    beat.style.setProperty('--beat', Math.max(0, 1 - distance * 4).toFixed(3));
  }

  toggle.hidden = !available;
  toggle.addEventListener('click', () => {
    clearCombo();
    state.enabled = !state.enabled;
    if (state.enabled) beginRhythmSession(state, performance.now());
    render();
  });
  render();

  return {
    pushMultiplier,
    update,
    beginSession() {
      beginRhythmSession(state, performance.now());
      clearCombo();
    },
    resetOnResume() {
      resetRhythmOnResume(state, performance.now());
      clearCombo();
    },
  };
}
