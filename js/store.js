const KEY = 'quran-app';

export const RECITERS = [
  ['ar.alafasy', 128, 'Мишари Рашид Аль-Афаси'],
  ['ar.husary', 128, 'Махмуд Халиль Аль-Хусари'],
  ['ar.minshawi', 128, 'Мухаммад Сиддик Аль-Миншави'],
  ['ar.mahermuaiqly', 128, 'Махир Аль-Муайкли'],
  ['ar.abdulsamad', 64, 'Абдул-Басит Абдус-Самад'],
  ['ar.abdurrahmaansudais', 192, 'Абдуррахман Ас-Судайс'],
];

export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);
const int = (v, min, max, fallback) => (Number.isInteger(v) && v >= min && v <= max ? v : fallback);
const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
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
  const khatm = isObject(s.khatm) ? s.khatm : null;
  return {
    lang: oneOf(s.lang, ['kk', 'ru'], 'kk'),
    theme: oneOf(s.theme, ['light', 'dark'], document.documentElement.dataset.theme || 'light'),
    size: int(s.size, 0, 4, 1),
    mode: oneOf(s.mode, ['ayah', 'flow'], 'ayah'),
    arabic: s.arabic !== false,
    translit: s.translit !== false,
    translation: s.translation !== false,
    reciter: oneOf(s.reciter, RECITERS.map((r) => r[0]), RECITERS[0][0]),
    asr: int(s.asr, 0, 1, 1),
    place: cleanPlace(s.place),
    last: isRef(`${last.s}:${last.a}`) ? { s: +last.s, a: +last.a } : null,
    bookmarks: Array.isArray(s.bookmarks) ? [...new Set(s.bookmarks.filter(isRef))].slice(0, 2000) : [],
    hifz: cleanRecord(s.hifz, 6236, (k, x) => isRef(k) && isObject(x) && isDate(x.due) && { level: int(x.level, 0, 6, 0), due: x.due }),
    prayed: cleanRecord(s.prayed, 800, (k, x) => isDate(k) && Array.isArray(x) && PRAYERS.filter((p) => x.includes(p))),
    fasted: Array.isArray(s.fasted) ? [...new Set(s.fasted.filter(isDate))].slice(-800) : [],
    khatm: khatm && isDate(khatm.end) ? { end: khatm.end, page: int(khatm.page, 0, 604, 0) } : null,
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
