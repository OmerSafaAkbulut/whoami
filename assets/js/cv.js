import { load, CORE_SCHEMA } from '../vendor/js-yaml.mjs';

export const TYPES = {
  work: { label: 'Experience', code: 'WORK' },
  project: { label: 'Project', code: 'PROJ' },
  education: { label: 'Education', code: 'EDU' },
  training: { label: 'Training', code: 'TRAIN' },
  certificate: { label: 'Certificate', code: 'CERT' },
  award: { label: 'Award', code: 'AWARD' },
  exam: { label: 'Exam', code: 'EXAM' },
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function parseCv(text, filename = '') {
  const data = /\.json$/i.test(filename) ? JSON.parse(text) : load(text, { schema: CORE_SCHEMA });
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('the file does not hold a CV object');
  }
  if (!str(data.basics?.name)) throw new Error('basics.name is missing');
  return normalize(data);
}

function str(value) {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number') return String(value);
  return '';
}

function list(value) {
  return Array.isArray(value) ? value.filter((item) => item && typeof item === 'object') : [];
}

function words(value) {
  return Array.isArray(value) ? value.map(str).filter(Boolean) : [];
}

export function parseDate(value) {
  const match = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(str(value));
  if (!match) return null;
  const month = match[2] ? Number(match[2]) : null;
  if (month !== null && (month < 1 || month > 12)) return null;
  return { year: Number(match[1]), month, iso: match[2] ? `${match[1]}-${match[2]}` : match[1] };
}

export function formatDate(date) {
  if (!date) return '';
  return date.month ? `${MONTHS[date.month - 1]} ${date.year}` : String(date.year);
}

export function isFuture(date) {
  if (!date) return false;
  const now = new Date();
  const month = date.month ?? 12;
  return date.year > now.getFullYear() || (date.year === now.getFullYear() && month > now.getMonth() + 1);
}

function entry(type, item, index, fields) {
  return {
    id: `${type}-${index}`,
    type,
    order: index,
    start: parseDate(item.startDate ?? item.date),
    end: parseDate(item.endDate),
    org: '',
    title: '',
    location: str(item.location),
    summary: str(item.summary),
    highlights: words(item.highlights),
    keywords: words(item.keywords),
    url: str(item.url),
    ...fields,
  };
}

function sortKey(item) {
  if (!item.start && !item.end) return '';
  if (!item.end && item.type === 'work') return '9999';
  return (item.start ?? item.end).iso;
}

function buildLog(cv) {
  const log = [
    ...cv.work.map((w, i) => entry('work', w, i, { org: str(w.name), title: str(w.position) })),
    ...cv.projects.map((p, i) =>
      entry('project', p, i, { org: str(p.entity) || 'Personal project', title: str(p.name), summary: str(p.description) }),
    ),
    ...cv.education.map((e, i) =>
      entry('education', e, i, {
        org: str(e.institution),
        title: [str(e.studyType), str(e.area)].filter(Boolean).join(' '),
        summary: str(e.score),
        highlights: words(e.courses),
      }),
    ),
    ...cv.training.map((t, i) => {
      const provider = str(t.provider);
      return entry('training', t, i, { org: provider === str(t.name) ? '' : provider, title: str(t.name) || provider });
    }),
    ...cv.certificates.map((c, i) => entry('certificate', c, i, { org: str(c.issuer), title: str(c.name) })),
    ...cv.awards.map((a, i) => entry('award', a, i, { org: str(a.awarder), title: str(a.title) })),
    ...cv.exams.map((x, i) =>
      entry('exam', x, i, { org: str(x.organizer), title: [str(x.name), str(x.score)].filter(Boolean).join(': '), name: str(x.name), score: str(x.score) }),
    ),
  ];
  return log
    .filter((item) => item.title || item.org)
    .sort((a, b) => sortKey(b).localeCompare(sortKey(a)) || (b.start?.iso ?? '').localeCompare(a.start?.iso ?? ''));
}

function normalize(data) {
  const basics = data.basics ?? {};
  const location = basics.location ?? {};
  const cv = {
    basics: {
      name: str(basics.name),
      label: str(basics.label),
      status: str(basics.status),
      summary: str(basics.summary),
      email: str(basics.email),
      url: str(basics.url),
      location: {
        address: str(location.address),
        city: str(location.city),
        region: str(location.region),
        countryCode: str(location.countryCode),
      },
      profiles: list(basics.profiles).map((p) => ({
        network: str(p.network),
        username: str(p.username),
        url: str(p.url),
      })),
    },
    work: list(data.work),
    projects: list(data.projects),
    education: list(data.education),
    training: list(data.training),
    certificates: list(data.certificates),
    awards: list(data.awards),
    exams: list(data.exams),
    learning: list(data.learning)
      .map((l) => ({ name: str(l.name), summary: str(l.summary), url: str(l.url) }))
      .filter((l) => l.name),
    skills: list(data.skills)
      .map((s) => ({ name: str(s.name), keywords: words(s.keywords) }))
      .filter((s) => s.name || s.keywords.length),
    languages: list(data.languages)
      .map((l) => ({ language: str(l.language), fluency: str(l.fluency) }))
      .filter((l) => l.language),
    meta: {
      lastModified: parseDate(str(data.meta?.lastModified).slice(0, 10)),
      source: str(data.meta?.source),
    },
  };
  cv.log = buildLog(cv);
  return cv;
}

export function dateRange(item) {
  const { start, end } = item;
  const expected = item.type === 'education' && isFuture(end);
  if (start && end) {
    if (start.iso === end.iso) return formatDate(end);
    return `${formatDate(start)} – ${formatDate(end)}${expected ? ' (expected)' : ''}`;
  }
  if (expected) return `Expected ${formatDate(end)}`;
  if (start) return item.type === 'work' || item.type === 'education' ? `${formatDate(start)} – Present` : formatDate(start);
  return formatDate(end);
}

export function placeName(location) {
  const country = countryName(location.countryCode);
  return [location.city, location.region, country].filter(Boolean).join(', ');
}

function countryName(code) {
  if (!/^[A-Za-z]{2}$/.test(code)) return code;
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

export function contactLinks(basics) {
  const links = [];
  if (basics.email) links.push({ label: 'Email', href: `mailto:${basics.email}` });
  if (basics.url) links.push({ label: 'Website', href: basics.url });
  for (const p of basics.profiles) {
    if (p.url) links.push({ label: p.network || p.username || 'Profile', href: p.url });
  }
  return links;
}
