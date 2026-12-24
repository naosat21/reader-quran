const KEY = 'quran-app';

export const RECITERS = [
  ['ar.alafasy', 128, 'Mishari Rashid Alafasy'],
  ['ar.husary', 128, 'Mahmoud Khalil Al-Husary'],
  ['ar.minshawi', 128, 'Mohamed Siddiq Al-Minshawi'],
  ['ar.mahermuaiqly', 128, 'Maher Al-Muaiqly'],
  ['ar.abdulsamad', 64, 'Abdul Basit Abdus Samad'],
  ['ar.abdurrahmaansudais', 192, 'Abdurrahman As-Sudais'],
];

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);
const int = (v, min, max, fallback) => (Number.isInteger(v) && v >= min && v <= max ? v : fallback);
const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const counts = (v) => (Array.isArray(v) ? v.slice(0, 20).map((n) => int(n, 0, 100, 0)) : []);
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

function isRef(v) {
  const m = typeof v === 'string' && /^(\d{1,3}):(\d{1,3})$/.exec(v);
  return Boolean(m) && +m[1] >= 1 && +m[1] <= 114 && +m[2] >= 1 && +m[2] <= 286;
}

function isZone(v) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: v });
    return typeof v === 'string';
  } catch {
    return false;
  }
}

export function cleanPlace(p) {
  if (!isObject(p)) return null;
  const lat = Number(p.lat);
  const lng = Number(p.lng);
  if (!(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) return null;
  const kind = oneOf(p.kind, ['kz', 'world'], null);
  if (!kind || (kind === 'world' && !isZone(p.tz))) return null;
  return { kind, name: text(p.name, 80), area: text(p.area, 120), lat: String(p.lat).slice(0, 12), lng: String(p.lng).slice(0, 12), tz: kind === 'world' ? p.tz : 'KZ' };
}

function cleanRecord(v, limit, keep) {
  if (!isObject(v)) return {};
  return Object.fromEntries(Object.entries(v).slice(-limit).map(([k, x]) => [k, keep(k, x)]).filter(([, x]) => x));
}

function clean(raw) {
  const s = isObject(raw) ? raw : {};
  const last = isObject(s.last) ? s.last : {};
  const tasbih = isObject(s.tasbih) ? s.tasbih : {};
  const azkar = isObject(s.azkar) && isDate(s.azkar.date) ? s.azkar : null;
  const khatm = isObject(s.khatm) ? s.khatm : null;
  return {
    lang: oneOf(s.lang, ['kk', 'ru'], 'kk'),
    theme: oneOf(s.theme, ['light', 'dark'], document.documentElement.dataset.theme || 'light'),
    size: int(s.size, 0, 4, 1),
    mode: oneOf(s.mode, ['ayah', 'flow', 'page'], 'ayah'),
    onboarded: s.onboarded === true || Boolean(s.place || s.last),
    autoNext: s.autoNext === true,
    arabic: s.arabic !== false,
    translit: s.translit !== false,
    translation: s.translation !== false,
    reciter: oneOf(s.reciter, RECITERS.map((r) => r[0]), RECITERS[0][0]),
    asr: int(s.asr, 0, 1, 1),
    place: cleanPlace(s.place),
    last: isRef(`${last.s}:${last.a}`) ? { s: +last.s, a: +last.a } : null,
    namaz: oneOf(s.namaz, ['man', 'woman'], 'man'),
    azkar: azkar && { date: azkar.date, morning: counts(azkar.morning), evening: counts(azkar.evening), after: counts(azkar.after) },
    bookmarks: Array.isArray(s.bookmarks) ? [...new Set(s.bookmarks.filter(isRef))].slice(0, 2000) : [],
    hifz: cleanRecord(s.hifz, 6236, (k, x) => isRef(k) && isObject(x) && isDate(x.due) && { level: int(x.level, 0, 6, 0), due: x.due }),
    khatm: khatm && isDate(khatm.end) ? { end: khatm.end, page: int(khatm.page, 0, 604, 0), mark: isObject(khatm.mark) && isDate(khatm.mark.date) ? { date: khatm.mark.date, page: int(khatm.mark.page, 0, 604, 0) } : null } : null,
    tasbih: { phrase: int(tasbih.phrase, 0, 4, 0), count: int(tasbih.count, 0, 1e6, 0), target: oneOf(tasbih.target, [0, 33, 99, 100], 33), total: int(tasbih.total, 0, 1e9, 0), series: tasbih.series === true },
  };
}

function read() {
  try {
    return clean(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return clean({});
  }
}

export const state = read();

export function save(patch) {
  Object.assign(state, patch);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    return false;
  }
  return true;
}

export const exportState = () => JSON.stringify(state, null, 2);

export function importState(json) {
  const raw = JSON.parse(json);
  if (!isObject(raw) || !raw.lang) throw new Error('format');
  return save(clean(raw));
}

export function toggleBookmark(ref) {
  const has = state.bookmarks.includes(ref);
  save({ bookmarks: has ? state.bookmarks.filter((r) => r !== ref) : [ref, ...state.bookmarks] });
  return !has;
}
