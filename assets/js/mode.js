import { prefersReducedMotion } from './dom.js';

const KEY = 'whoami.mode';
const THEME_COLOR = { blue: '#F3F5F8', red: '#17120B' };
const root = document.documentElement;

export function currentMode() {
  return root.dataset.mode === 'red' ? 'red' : 'blue';
}

function sync() {
  const mode = currentMode();
  for (const button of document.querySelectorAll('[data-set-mode]')) {
    button.setAttribute('aria-pressed', String(button.dataset.setMode === mode));
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[mode]);
}

export function setMode(mode, origin) {
  if (mode !== 'red' && mode !== 'blue') mode = currentMode() === 'red' ? 'blue' : 'red';
  if (mode === currentMode()) return;

  const apply = () => {
    root.dataset.mode = mode;
    try {
      localStorage.setItem(KEY, mode);
    } catch {}
    sync();
  };

  if (!document.startViewTransition || prefersReducedMotion()) {
    apply();
    return;
  }
  // The red name is set in VT323. Wait for it so the first switch does not
  // flash the fallback font inside the transition.
  const font = mode === 'red' && document.fonts ? document.fonts.load('1em VT323') : Promise.resolve();
  font.catch(() => {}).then(() => transition(apply, origin));
}

function transition(apply, origin) {
  const box = origin?.getBoundingClientRect();
  const x = box ? box.left + box.width / 2 : innerWidth / 2;
  const y = box ? box.top + box.height / 2 : 0;
  root.style.setProperty('--vt-x', `${x}px`);
  root.style.setProperty('--vt-y', `${y}px`);
  root.style.setProperty('--vt-r', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`);
  document.startViewTransition(apply);
}

export function setupMode() {
  sync();
  for (const button of document.querySelectorAll('[data-set-mode]')) {
    button.addEventListener('click', () => setMode(button.dataset.setMode, button));
  }
}
