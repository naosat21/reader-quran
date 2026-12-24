import { index } from './data.js';

export const fold = (text) => text.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const foldArabic = (text) => text.replace(/[ٱأإآاءٰ]/g, '').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^\u0621-\u064a ]/g, '').replace(/ +/g, ' ').trim();
export const isArabic = (text) => /[\u0621-\u064a]/.test(text);

export function parseQuery(query) {
  const found = /^(\d{1,3})\s*[:\s.-]\s*(\d{1,3})$/.exec(query);
  return found && [+found[1], +found[2]];
}

export function matchSurahs(query) {
  const needle = fold(query).replace(/ /g, '');
  const arabic = isArabic(query) && foldArabic(query);
  return index.surahs.map((surah, i) => [surah, i]).filter(([surah, i]) =>
    String(i + 1) === query
    || (needle && [surah.kk, surah.ru].some((name) => fold(name).replace(/ /g, '').includes(needle)))
    || (arabic && foldArabic(surah.ar).includes(arabic)));
}
