import { state } from './store.js';

const cache = new Map();

export async function getJson(url, timeout = 15000) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeout), credentials: 'omit' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function once(url) {
  if (!cache.has(url)) {
    const request = getJson(url, 30000);
    request.catch(() => cache.delete(url));
    cache.set(url, request);
  }
  return cache.get(url);
}

export let index = null;

export async function loadIndex() {
  index = await once('data/surahs.json');
  return index;
}

export const loadSurah = (n) => once(`data/quran/${n}.json`);
export const loadCities = () => once('data/cities.json');
export const loadNames = () => once('data/names.json');
export const loadPrayers = () => once('data/prayers.json');
export const loadMagnetic = () => once('data/wmm.json');
export const loadCalendar = () => once('data/calendar.json');

export async function loadAllSurahs(progress = () => {}) {
  const result = new Array(114);
  let done = 0;
  let next = 0;
  const worker = async () => {
    while (next < 114) {
      const i = next++;
      result[i] = await loadSurah(i + 1);
      progress(++done / 114);
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  return result;
}

export const surahName = (n) => index.surahs[n - 1][state.lang];
export const parseRef = (ref) => ref.split(':').map(Number);
export const refExists = (s, a) => Number.isInteger(s) && s >= 1 && s <= 114 && Number.isInteger(a) && a >= 1 && a <= index.surahs[s - 1].count;
export const refTitle = (s, a) => `${surahName(s)}, ${s}:${a}`;

export function pageOf(s, a) {
  let low = 0;
  let high = index.pages.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    const [ps, pa] = index.pages[middle];
    if (ps < s || (ps === s && pa <= a)) low = middle;
    else high = middle - 1;
  }
  return low + 1;
}

export const readHref = (s, a = 1) => (state.mode === 'page' ? `#/page/${pageOf(s, a)}` : `#/quran/${s}/${a}`);

export async function getAyah(ref) {
  const [s, a] = parseRef(ref);
  const data = await loadSurah(s);
  return { s, a, ar: data.ar[a - 1], text: data[state.lang][a - 1], kk: data.kk[a - 1], ru: data.ru[a - 1], tr: data.tr[a - 1] };
}
