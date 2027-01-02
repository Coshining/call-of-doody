import { LEVEL_ORDER, LEVELS, type LevelDefinition, type Mode } from '../game';
import { Map as MapIcon, X, createElement } from 'lucide';
import { createLevelPreview } from './level-preview';

export interface LevelEntryView {
  readonly introOpen: boolean;
  showIntro(level: LevelDefinition | undefined): void;
  dismissIntro(): void;
  closeMenu(): void;
  renderEntryLabel(mode: Mode, level: LevelDefinition | undefined): void;
}

function navigate(search: string): void {
  const url = new URL(location.href);
  url.search = search;
  url.hash = '';
  location.assign(url.href);
}

export function createLevelEntry(mode: Mode, level: LevelDefinition | undefined): LevelEntryView {
  const entry = document.querySelector<HTMLButtonElement>('#level-menu')!;
  const entryIcon = document.querySelector<HTMLElement>('#level-menu-icon')!;
  const entryLabel = document.querySelector<HTMLElement>('#level-menu-label')!;
  const panel = document.querySelector<HTMLElement>('#level-menu-panel')!;
  const close = document.querySelector<HTMLButtonElement>('#level-menu-close')!;
  const options = document.querySelector<HTMLElement>('#level-menu-options')!;
  const endless = document.querySelector<HTMLButtonElement>('#mode-endless')!;
  const single = document.querySelector<HTMLButtonElement>('#mode-single')!;
  const intro = document.querySelector<HTMLElement>('#level-intro')!;
  const introId = document.querySelector<HTMLElement>('#level-intro-id')!;
  const introTitle = document.querySelector<HTMLElement>('#level-intro-title')!;
  const introNote = document.querySelector<HTMLElement>('#level-intro-note')!;
  const introStart = document.querySelector<HTMLButtonElement>('#level-intro-start')!;
  const previewCanvas = document.querySelector<HTMLCanvasElement>('#level-preview')!;
  const preview = createLevelPreview(previewCanvas);
  let introOpen = false;

  entryIcon.replaceChildren(createElement(MapIcon));
  close.replaceChildren(createElement(X));

  for (const id of LEVEL_ORDER) {
    const def = LEVELS[id];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'level-option';
    button.dataset.level = id;
    const name = document.createElement('strong');
    name.textContent = `${id} ${def.name}`;
    const note = document.createElement('span');
    note.textContent = def.description;
    button.append(name, note);
    button.addEventListener('click', () => navigate(`level=${id}`));
    options.append(button);
  }

  function closeMenu(): void {
    panel.hidden = true;
    entry.setAttribute('aria-expanded', 'false');
  }

  function openMenu(): void {
    panel.hidden = false;
    entry.setAttribute('aria-expanded', 'true');
    close.focus({ preventScroll: true });
  }

  entry.addEventListener('click', () => {
    if (panel.hidden) openMenu();
    else closeMenu();
  });
  close.addEventListener('click', closeMenu);
  panel.addEventListener('click', event => {
    if (event.target === panel) closeMenu();
  });
  window.addEventListener('keydown', event => {
    if (event.code === 'Escape' && !panel.hidden) closeMenu();
  });
  endless.addEventListener('click', () => navigate(''));
  single.addEventListener('click', () => navigate('mode=single'));

  function renderEntryLabel(currentMode: Mode, currentLevel: LevelDefinition | undefined): void {
    const label = currentLevel ? `${currentLevel.id} ${currentLevel.name}`
      : currentMode === 'single' ? 'P0 单关' : 'P1 无尽';
    entryLabel.textContent = label;
    entry.title = currentLevel?.description ?? '选择关卡';
    entry.setAttribute('aria-label',
      currentLevel ? `选关：${label}。${currentLevel.description}` : `选关：${label}`);
    if (currentLevel) entry.dataset.level = currentLevel.id;
    else delete entry.dataset.level;
  }

  function showIntro(currentLevel: LevelDefinition | undefined): void {
    if (!currentLevel) {
      preview.stop();
      return;
    }
    introId.textContent = `第 ${currentLevel.id} 关`;
    introTitle.textContent = currentLevel.name;
    introNote.textContent = currentLevel.description;
    intro.hidden = false;
    introOpen = true;
    preview.start(currentLevel.id);
    introStart.focus({ preventScroll: true });
  }

  function dismissIntro(): void {
    if (!introOpen) return;
    preview.stop();
    introOpen = false;
    intro.hidden = true;
  }

  introStart.addEventListener('click', dismissIntro);
  renderEntryLabel(mode, level);

  return {
    get introOpen() { return introOpen; },
    showIntro,
    dismissIntro,
    closeMenu,
    renderEntryLabel,
  };
}
