import { h, safeUrl, shortUrl } from './dom.js';
import { dateRange, placeName, contactLinks } from './cv.js';

const KEY = 'whoami.private';
const FIELDS = ['email', 'phone', 'address'];

function loadSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return saved && typeof saved === 'object' ? saved : null;
  } catch {
    return null;
  }
}

function forgetSaved() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

function fileTitle(name) {
  const ascii = name
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${ascii || 'CV'}-CV`;
}

function section(title, ...content) {
  const body = content.flat().filter(Boolean);
  return body.length ? h('section', { class: 'p-section' }, h('h2', { text: title }), body) : null;
}

function item(head, date, sub, text, bullets, tools, toolsLabel = 'Tools') {
  return h(
    'div',
    { class: 'p-item' },
    h('p', { class: 'p-head' }, h('span', { class: 'p-what', text: head }), date && h('span', { class: 'p-date', text: date })),
    sub && h('p', { class: 'p-sub', text: sub }),
    text && h('p', { text }),
    bullets?.length > 0 && h('ul', {}, bullets.map((b) => h('li', { text: b }))),
    tools?.length > 0 && h('p', { class: 'p-tools', text: `${toolsLabel}: ${tools.join(', ')}` }),
  );
}

function line(label, text, date) {
  return h(
    'p',
    { class: 'p-head p-line' },
    h('span', {}, h('strong', { text: text ? `${label}:` : label }), text && ` ${text}`),
    date && h('span', { class: 'p-date', text: date }),
  );
}

function plainLink(href) {
  const url = safeUrl(href);
  return url ? h('a', { href: url, text: shortUrl(url) }) : null;
}

export function buildPrintCv(cv, details = {}) {
  const { basics } = cv;
  const email = details.email || basics.email;
  const where = details.address || placeName(basics.location);
  const reach = [
    email && plainLink(`mailto:${email}`),
    details.phone && h('span', { text: details.phone }),
    where && h('span', { text: where }),
  ].filter(Boolean);
  const profiles = contactLinks({ ...basics, email: '' })
    .map((l) => plainLink(l.href))
    .filter(Boolean);
  const joined = (parts) => parts.flatMap((part, i) => (i ? [' | ', part] : [part]));

  const byType = (type) => cv.log.filter((e) => e.type === type);
  const projects = byType('project').sort((a, b) => a.order - b.order);
  const learning = [...byType('certificate'), ...byType('training')];

  return [
    h(
      'header',
      { class: 'p-top' },
      h('h1', { text: basics.name }),
      basics.label && h('p', { class: 'p-label', text: basics.label }),
      reach.length > 0 && h('p', { class: 'p-contact' }, joined(reach)),
      profiles.length > 0 && h('p', { class: 'p-contact' }, joined(profiles)),
    ),
    section('Summary', basics.summary && h('p', { text: basics.summary })),
    section(
      'Education',
      byType('education').map((e) =>
        item([e.title, e.org].filter(Boolean).join(', '), dateRange(e), e.location, e.summary, [], e.highlights, 'Courses'),
      ),
    ),
    section(
      'Experience',
      byType('work').map((e) =>
        item([e.title, e.org].filter(Boolean).join(', '), dateRange(e), e.location, e.summary, e.highlights, e.keywords),
      ),
    ),
    section(
      'Projects',
      projects.map((e) =>
        item(
          e.title,
          dateRange(e) || (e.org !== 'Personal project' && e.org),
          safeUrl(e.url) && shortUrl(safeUrl(e.url)),
          e.summary,
          e.highlights,
          e.keywords,
        ),
      ),
    ),
    section(
      'Skills',
      cv.skills.map((s) => h('p', {}, s.name && h('strong', { text: `${s.name}: ` }), s.keywords.join(', '))),
    ),
    section(
      [byType('certificate').length && 'Certifications', byType('training').length && 'Training'].filter(Boolean).join(' and '),
      learning.map((e) => line([e.title, e.org !== e.title && e.org].filter(Boolean).join(', '), e.summary, dateRange(e))),
    ),
    section('Awards', byType('award').map((e) => line([e.title, e.org].filter(Boolean).join(', '), e.summary, dateRange(e)))),
    section(
      'Test Scores',
      byType('exam')
        .sort((a, b) => a.order - b.order)
        .map((e) => line([e.name, e.org].filter(Boolean).join(', ') || e.score, e.name || e.org ? e.score : '', dateRange(e))),
    ),
    section(
      'Languages',
      cv.languages.length > 0 &&
        h('p', { text: cv.languages.map((l) => (l.fluency ? `${l.language} (${l.fluency})` : l.language)).join(', ') }),
    ),
  ].filter(Boolean);
}

// The PDF uses static font files. Load them before printing so the browser does not fall back.
function loadPrintFonts() {
  if (!document.fonts?.load) return Promise.resolve();
  const sample = 'Aa İı';
  const fonts = ['400', '700', 'italic 400'].map((f) => document.fonts.load(`${f} 10pt "Red Hat Text Print"`, sample));
  const timeout = new Promise((resolve) => setTimeout(resolve, 2000));
  return Promise.race([Promise.all(fonts), timeout]).catch(() => {});
}

export function setupPrint(getCv) {
  const target = document.getElementById('print-cv');
  const dialog = document.getElementById('pdf-dialog');
  const form = dialog.querySelector('form');
  const remember = form.elements.remember;
  const forget = dialog.querySelector('[data-forget]');
  let details = null;
  let title = document.title;

  const fill = () => {
    const saved = loadSaved();
    const cv = getCv();
    for (const name of FIELDS) form.elements[name].value = saved?.[name] ?? '';
    if (!form.elements.email.value && cv?.basics.email) form.elements.email.value = cv.basics.email;
    remember.checked = Boolean(saved);
    forget.hidden = !saved;
  };

  const open = () => {
    if (!getCv()) return;
    loadPrintFonts();
    fill();
    dialog.showModal();
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    details = Object.fromEntries(FIELDS.map((name) => [name, form.elements[name].value.trim()]));
    if (remember.checked) {
      try {
        localStorage.setItem(KEY, JSON.stringify(details));
      } catch {}
    } else {
      forgetSaved();
    }
    dialog.close();
    await loadPrintFonts();
    requestAnimationFrame(() => window.print());
  });
  dialog.querySelector('[data-cancel]').addEventListener('click', () => dialog.close());
  forget.addEventListener('click', () => {
    forgetSaved();
    for (const name of FIELDS) form.elements[name].value = '';
    remember.checked = false;
    forget.hidden = true;
  });

  let printing = false;
  addEventListener('beforeprint', () => {
    const cv = getCv();
    if (!cv || printing) return;
    printing = true;
    title = document.title;
    document.title = fileTitle(cv.basics.name);
    target.replaceChildren(...buildPrintCv(cv, details ?? loadSaved() ?? {}));
  });
  addEventListener('afterprint', () => {
    if (!printing) return;
    printing = false;
    document.title = title;
    target.replaceChildren();
    details = null;
  });

  return open;
}
