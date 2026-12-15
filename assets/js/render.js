import { h, safeUrl, shortUrl } from './dom.js';
import { TYPES, dateRange, formatDate, isFuture, placeName, contactLinks } from './cv.js';

const TYPE_ORDER = Object.keys(TYPES);

function heading(id, text, cmd, suffix = '') {
  return h(
    'h2',
    { class: 'section-title', id },
    h('span', { class: 'cmd', 'aria-hidden': 'true', text: cmd }),
    text,
    suffix && h('span', { class: 'cmd', 'aria-hidden': 'true', text: suffix }),
  );
}

function link({ label, href }, className) {
  const url = safeUrl(href);
  if (!url) return null;
  // Email copies the address instead of opening a mail app.
  if (url.startsWith('mailto:')) return h('button', { type: 'button', class: className, 'data-copy': url.slice(7) }, label);
  return h('a', { class: className, href: url }, label);
}

function hero(cv) {
  const { basics } = cv;
  const updated = formatDate(cv.meta.lastModified);
  const graduation = cv.log.find((item) => item.type === 'education' && isFuture(item.end));
  const facts = [
    ['Status', basics.status],
    ['Graduating', graduation && formatDate(graduation.end)],
    ['Based in', placeName(basics.location)],
    ['Languages', cv.languages.map((l) => (l.fluency ? `${l.language} (${l.fluency})` : l.language)).join(', ')],
    ['Training', cv.training.map((t) => String(t.name ?? '').trim()).filter(Boolean).join(', ')],
  ].filter(([, value]) => value);

  return h(
    'section',
    { class: 'hero wrap', 'aria-labelledby': 'name' },
    h(
      'div',
      { class: 'hero-main' },
      h(
        'p',
        { class: 'kicker' },
        h('span', { class: 'for-blue' }, h('span', { class: 'live', 'aria-hidden': 'true' }), updated ? `Profile · updated ${updated}` : 'Profile'),
        h('span', { class: 'for-red', text: 'guest@whoami:~$ whoami' }),
      ),
      h('h1', { class: 'name', id: 'name', tabindex: '-1' }, basics.name, h('span', { class: 'cursor', 'aria-hidden': 'true' })),
      basics.label && h('p', { class: 'label', text: basics.label }),
      basics.summary && h('p', { class: 'summary', text: basics.summary }),
      h('ul', { class: 'links', 'aria-label': 'Links' }, contactLinks(basics).map((l) => h('li', {}, link(l)))),
    ),
    facts.length > 0 &&
      h(
        'aside',
        { class: 'status', 'aria-labelledby': 'status-title' },
        h(
          'h2',
          { class: 'status-title', id: 'status-title' },
          h('span', { class: 'cmd', 'aria-hidden': 'true', text: '$ cat /etc/' }),
          'Status',
        ),
        h('dl', {}, facts.map(([term, value]) => [h('dt', { text: term }), h('dd', { text: value })])),
      ),
  );
}

function hexDump(text, lines = 4) {
  const bytes = new TextEncoder().encode(text).slice(0, lines * 8);
  const out = [];
  for (let i = 0; i < bytes.length; i += 8) {
    const chunk = Array.from(bytes.slice(i, i + 8));
    const hex = chunk.map((b) => b.toString(16).padStart(2, '0')).join(' ').padEnd(23);
    const ascii = chunk.map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '.')).join('');
    out.push(`${i.toString(16).padStart(4, '0')}  ${hex}  ${ascii}`);
  }
  return out.join('\n');
}

function rowLine(item, index, tag) {
  const type = TYPES[item.type];
  const time = dateRange(item);
  return h(
    tag,
    { class: 'line' },
    h('span', { class: 'c-no', 'aria-hidden': 'true', text: String(index + 1) }),
    h('span', { class: 'c-time', text: time }),
    h('span', { class: 'c-src', text: item.org }),
    h('span', { class: 'c-type' }, h('span', { class: 'for-blue', text: type.label }), h('span', { class: 'for-red', text: type.code })),
    h('span', { class: 'c-info', text: item.title || item.org }),
  );
}

function rowBody(item) {
  const url = safeUrl(item.url);
  const meta = [item.location, url && h('a', { href: url, text: shortUrl(url) })].filter(Boolean);
  return h(
    'div',
    { class: 'row-body' },
    h(
      'div',
      { class: 'body-main' },
      meta.length > 0 && h('p', { class: 'body-meta' }, meta.flatMap((part, i) => (i ? [' · ', part] : [part]))),
      item.summary && h('p', { class: 'body-text', text: item.summary }),
      item.highlights.length > 0 && h('ul', { class: 'highlights' }, item.highlights.map((text) => h('li', { text }))),
      item.keywords.length > 0 && h('ul', { class: 'tags', 'aria-label': 'Tools' }, item.keywords.map((text) => h('li', { text }))),
    ),
    h('pre', { class: 'hex', 'aria-hidden': 'true', text: hexDump(`${item.title} @ ${item.org}`) }),
  );
}

function hasBody(item) {
  return Boolean(item.location || item.summary || item.url || item.highlights.length || item.keywords.length);
}

function row(item, index) {
  const li = h('li', { class: 'row', 'data-type': item.type });
  li.style.setProperty('--i', index);
  if (hasBody(item)) li.append(h('details', {}, rowLine(item, index, 'summary'), rowBody(item)));
  else li.append(rowLine(item, index, 'div'));
  return li;
}

function logSection(cv) {
  const counts = {};
  for (const item of cv.log) counts[item.type] = (counts[item.type] ?? 0) + 1;
  const types = TYPE_ORDER.filter((t) => counts[t]);
  let filter = 'all';

  const rows = h('ol', { class: 'rows', 'aria-labelledby': 'log-title' });
  const meta = h('p', { class: 'log-meta', 'aria-live': 'polite' });
  const expand = h('button', { class: 'ghost', type: 'button', 'aria-pressed': 'false', text: 'Expand all' });

  const chip = (value, label, count) =>
    h(
      'button',
      { class: 'chip', type: 'button', 'data-type': value, 'aria-pressed': String(value === filter) },
      value !== 'all' && h('span', { class: 'swatch', 'aria-hidden': 'true' }),
      label,
      h('span', { class: 'n', text: String(count) }),
    );
  const chips = h(
    'div',
    { class: 'chips', role: 'group', 'aria-label': 'Filter activity' },
    chip('all', 'All', cv.log.length),
    types.map((t) => chip(t, TYPES[t].label, counts[t])),
  );

  function draw() {
    const shown = filter === 'all' ? cv.log : cv.log.filter((item) => item.type === filter);
    const ordered = filter === 'project' ? [...shown].sort((a, b) => a.order - b.order) : shown;
    rows.replaceChildren(...ordered.map(row));
    const open = expand.getAttribute('aria-pressed') === 'true';
    for (const d of rows.querySelectorAll('details')) d.open = open;
    meta.textContent = filter === 'all' ? `${shown.length} entries` : `${shown.length} of ${cv.log.length} entries`;
    for (const c of chips.children) c.setAttribute('aria-pressed', String(c.dataset.type === filter));
  }

  chips.addEventListener('click', (event) => {
    const target = event.target.closest('.chip');
    if (!target || target.dataset.type === filter) return;
    filter = target.dataset.type;
    draw();
  });
  expand.addEventListener('click', () => {
    const open = expand.getAttribute('aria-pressed') !== 'true';
    expand.setAttribute('aria-pressed', String(open));
    expand.textContent = open ? 'Collapse all' : 'Expand all';
    for (const d of rows.querySelectorAll('details')) d.open = open;
  });

  draw();
  return h(
    'section',
    { class: 'section wrap', id: 'log', 'aria-labelledby': 'log-title' },
    h('div', { class: 'section-head' }, heading('log-title', 'Activity', '$ cat ', '.log'), meta),
    h('div', { class: 'toolbar' }, chips, expand),
    h(
      'div',
      { class: 'log' },
      h(
        'div',
        { class: 'log-head', 'aria-hidden': 'true' },
        ['No.', 'Time', 'Source', 'Type', 'Info'].map((text) => h('span', { text })),
      ),
      rows,
    ),
  );
}

function skillsSection(cv) {
  if (!cv.skills.length) return null;
  return h(
    'section',
    { class: 'section wrap', id: 'skills', 'aria-labelledby': 'skills-title' },
    h('div', { class: 'section-head' }, heading('skills-title', 'Skills', '$ ls ', '/')),
    h(
      'ul',
      { class: 'skills' },
      cv.skills.map((s) =>
        h(
          'li',
          { class: 'skill' },
          h('h3', { text: s.name || 'Other' }),
          h('ul', { class: 'tags' }, s.keywords.map((text) => h('li', { text }))),
        ),
      ),
    ),
  );
}

function learningSection(cv) {
  if (!cv.learning.length) return null;
  return h(
    'section',
    { class: 'section wrap', id: 'now', 'aria-labelledby': 'now-title' },
    h('div', { class: 'section-head' }, heading('now-title', 'Now learning', '$ tail -f ')),
    h(
      'ul',
      { class: 'now' },
      cv.learning.map((item) => {
        const url = safeUrl(item.url);
        return h(
          'li',
          { class: 'now-item' },
          h('span', { class: 'live', 'aria-hidden': 'true' }),
          h(
            'div',
            {},
            h('h3', {}, url ? h('a', { href: url, text: item.name }) : item.name),
            item.summary && h('p', { text: item.summary }),
          ),
        );
      }),
    ),
  );
}

function numberSections(main) {
  main.querySelectorAll('.section-title').forEach((title, i) => {
    title.prepend(h('span', { class: 'num', 'aria-hidden': 'true', text: String(i + 1).padStart(2, '0') }));
    title.append(h('span', { class: 'caret', 'aria-hidden': 'true', text: '_' }));
  });
}

function contactSection(cv) {
  const { email } = cv.basics;
  const links = contactLinks(cv.basics).filter((l) => !l.href.startsWith('mailto:'));
  return h(
    'section',
    { class: 'section wrap', id: 'contact', 'aria-labelledby': 'contact-title' },
    h('div', { class: 'section-head' }, heading('contact-title', 'Contact', '$ ./')),
    h(
      'div',
      { class: 'contact' },
      h('p', { class: 'contact-lead', text: cv.basics.status ? `${cv.basics.status}.` : 'Say hello.' }),
      email &&
        h(
          'p',
          { class: 'contact-email' },
          h('span', { class: 'address', text: email }),
          h('button', { type: 'button', class: 'btn', 'data-copy': email }, 'Copy'),
        ),
      links.length > 0 && h('ul', { class: 'contact-links' }, links.map((l) => h('li', {}, link(l)))),
    ),
  );
}

export function renderSite(cv) {
  document.title = `${cv.basics.name} · CV`;
  const description = document.querySelector('meta[name="description"]');
  if (description) description.content = cv.basics.summary || cv.basics.label;

  const main = document.getElementById('main');
  main.replaceChildren(...[hero(cv), logSection(cv), skillsSection(cv), learningSection(cv), contactSection(cv)].filter(Boolean));
  numberSections(main);
  main.classList.remove('is-loading');

  const source = safeUrl(cv.meta.source);
  const sourceLink = document.getElementById('source-link');
  sourceLink.hidden = !source;
  if (source) sourceLink.href = source;
}

export function renderError(message) {
  const main = document.getElementById('main');
  main.classList.remove('is-loading');
  main.replaceChildren(
    h(
      'section',
      { class: 'wrap hero' },
      h('h1', { class: 'name', text: 'Could not load the CV' }),
      h('p', { class: 'summary', text: message }),
      h('p', { class: 'summary' }, 'If you opened the file directly, run a local server instead: ', h('code', { text: 'python3 -m http.server' })),
    ),
  );
}
