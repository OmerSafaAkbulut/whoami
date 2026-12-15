import { parseCv } from './cv.js';
import { renderSite, renderError } from './render.js';
import { setupMode } from './mode.js';
import { setupPrint } from './print.js';
import { setupPalette } from './palette.js';
import { prefersReducedMotion } from './dom.js';
import { typewrite } from './typewriter.js';

const MAX_UPLOAD = 512 * 1024;
const state = { own: null, cv: null };
const getCv = () => state.cv;

const banner = document.getElementById('preview-banner');
const toast = document.getElementById('toast');
let toastTimer;

function notify(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 6000);
}

async function copy(button) {
  const text = button.dataset.copy;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    notify(text);
    return;
  }
  notify(`Copied ${text}`);
  const label = button.textContent;
  button.textContent = 'Copied';
  setTimeout(() => (button.textContent = label), 1500);
}

let observer;
function revealOnScroll() {
  observer?.disconnect();
  if (prefersReducedMotion() || !('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('reveal');
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('seen');
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -12% 0px' },
  );
  for (const section of document.querySelectorAll('#main .section')) observer.observe(section);
}

let sections = [];
let ticking = false;

// The current section is the last one whose top has passed a third of the screen.
// At the bottom of the page the short last sections never get there, so a section
// the visitor jumped to, or else the last one, counts instead.
function markCurrent() {
  ticking = false;
  const line = innerHeight / 3;
  const atBottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
  let current = null;
  for (const entry of sections) if (entry.section.getBoundingClientRect().top <= line) current = entry;
  if (atBottom && sections.length) {
    const jumped = sections.find((entry) => `#${entry.section.id}` === location.hash);
    current = jumped && jumped.section.getBoundingClientRect().top < innerHeight ? jumped : sections.at(-1);
  }
  for (const entry of sections) {
    if (entry === current) entry.link.setAttribute('aria-current', 'location');
    else entry.link.removeAttribute('aria-current');
  }
}

function trackSections() {
  sections = [];
  for (const link of document.querySelectorAll('.nav a[href^="#"]')) {
    const section = document.getElementById(link.hash.slice(1));
    link.hidden = !section;
    if (section) sections.push({ section, link });
  }
  markCurrent();
}

addEventListener(
  'scroll',
  () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(markCurrent);
  },
  { passive: true },
);
addEventListener('resize', markCurrent);
addEventListener('hashchange', markCurrent);

function show(cv, fileName = '') {
  state.cv = cv;
  renderSite(cv);
  revealOnScroll();
  trackSections();
  typewrite(document.getElementById('main'));
  banner.hidden = !fileName;
  banner.querySelector('[data-file]').textContent = fileName;
}

async function loadOwn() {
  try {
    const response = await fetch('cv.yaml', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`cv.yaml returned HTTP ${response.status}.`);
    state.own = parseCv(await response.text(), 'cv.yaml');
    show(state.own);
  } catch (error) {
    renderError(`cv.yaml could not be read: ${error.message}`);
  }
}

function setupUpload() {
  const input = document.getElementById('upload-input');
  for (const button of document.querySelectorAll('[data-upload]')) {
    button.addEventListener('click', () => input.click());
  }
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_UPLOAD) {
      notify(`${file.name} is larger than 512 KB.`);
      return;
    }
    try {
      show(parseCv(await file.text(), file.name), file.name);
      scrollTo({ top: 0 });
      document.getElementById('name')?.focus({ preventScroll: true });
    } catch (error) {
      notify(`Could not read ${file.name}: ${error.message}`);
    }
  });
  banner.querySelector('[data-restore]').addEventListener('click', () => {
    if (state.own) show(state.own);
  });
}

setupMode();
const openPdf = setupPrint(getCv);
for (const button of document.querySelectorAll('[data-pdf]')) button.addEventListener('click', openPdf);
setupUpload();
setupPalette({ getCv, openPdf });
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-copy]');
  if (button && button.textContent !== 'Copied') copy(button);
});
loadOwn();
