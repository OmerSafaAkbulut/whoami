import { h, prefersReducedMotion } from './dom.js';

// Plain-text blocks that type themselves in when they come into view.
const TARGETS = '.hero .label, .hero .summary, .now-item p, .contact-lead, .skill h3';
const MS_PER_CHAR = 14;
const MAX_MS = 900;
// Scrolling faster than this (px per ms) shows the text at once.
const FAST_SCROLL = 3;

const jobs = new Set();
let observer;
let fast = false;
let fastTimer;
let lastY = 0;
let lastTime = 0;

function prepare(el) {
  const text = el.textContent;
  const done = h('span', { class: 'tw-done', 'aria-hidden': 'true' });
  const rest = h('span', { class: 'tw-rest', 'aria-hidden': 'true', text });
  // Screen readers get the whole text straight away.
  el.replaceChildren(h('span', { class: 'sr-only', text }), done, rest);
  return { el, text, done, rest, started: false };
}

function finish(job) {
  if (!jobs.delete(job)) return;
  observer?.unobserve(job.el);
  job.el.classList.remove('typing');
  job.el.textContent = job.text;
}

function type(job) {
  if (job.started) return;
  job.started = true;
  const total = Math.min(job.text.length * MS_PER_CHAR, MAX_MS);
  const start = performance.now();
  job.el.classList.add('typing');
  const step = (now) => {
    if (!jobs.has(job)) return;
    const shown = Math.ceil(job.text.length * Math.min(1, (now - start) / total));
    if (fast || shown >= job.text.length) return finish(job);
    job.done.textContent = job.text.slice(0, shown);
    job.rest.textContent = job.text.slice(shown);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function finishAll() {
  for (const job of [...jobs]) finish(job);
}

function onScroll() {
  const now = performance.now();
  const speed = Math.abs(scrollY - lastY) / Math.max(now - lastTime, 1);
  lastY = scrollY;
  lastTime = now;
  if (speed < FAST_SCROLL) return;
  fast = true;
  clearTimeout(fastTimer);
  fastTimer = setTimeout(() => (fast = false), 200);
  // Anything already on screen or scrolled past is shown in full.
  for (const job of [...jobs]) if (job.el.getBoundingClientRect().top < innerHeight) finish(job);
}

export function typewrite(root) {
  finishAll();
  lastY = scrollY;
  lastTime = performance.now();
  observer?.disconnect();
  if (prefersReducedMotion() || !('IntersectionObserver' in window)) return;

  for (const el of root.querySelectorAll(TARGETS)) {
    if (el.children.length || !el.textContent.trim()) continue;
    jobs.add(prepare(el));
  }
  const byElement = new Map([...jobs].map((job) => [job.el, job]));
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const job = byElement.get(entry.target);
        if (!job) continue;
        // Something reached by jumping past it does not need to type.
        if (fast || entry.boundingClientRect.top < 0) finish(job);
        else type(job);
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  for (const job of jobs) observer.observe(job.el);
}

addEventListener('scroll', onScroll, { passive: true });
addEventListener('beforeprint', finishAll);
