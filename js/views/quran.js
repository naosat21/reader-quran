import { empty, h, icon, link } from '../dom.js';
import { index, loadAllSurahs, parseRef, refExists, refTitle, surahName } from '../data.js';
import { ayahs, tr } from '../i18n.js';
import { state } from '../store.js';

const LIMIT = 60;
const fold = (text) => text.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const foldArabic = (text) => text.replace(/[ٱأإآاءٰ]/g, '').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^\u0621-\u064a ]/g, '').replace(/ +/g, ' ').trim();
const isArabic = (text) => /[\u0621-\u064a]/.test(text);

const surahRow = (surah, i) =>
  link(`#/quran/${i + 1}`, { class: 'row surah-row' },
    h('span', { class: 'num' }, i + 1),
    h('span', { class: 'row-text' },
      h('strong', {}, surah[state.lang]),
      h('span', { class: 'muted' }, `${surah.place === 'makkah' ? tr('Меккелік', 'Мекканская') : tr('Мәдиналық', 'Мединская')}, ${ayahs(surah.count)}`)),
    h('span', { class: 'surah-ar', lang: 'ar', dir: 'rtl' }, surah.ar));

const juzRow = ([s, a], i) =>
  link(`#/quran/${s}/${a}`, { class: 'row' },
    h('span', { class: 'num' }, i + 1),
    h('span', { class: 'row-text' },
      h('strong', {}, tr(`${i + 1}-пара`, `Джуз ${i + 1}`)),
      h('span', { class: 'muted' }, refTitle(s, a))));

function highlight(text, words) {
  const lower = text.toLowerCase();
  const at = words.map((w) => [lower.indexOf(w), w.length]).filter(([i]) => i >= 0).sort((x, y) => x[0] - y[0])[0];
  if (!at) return text;
  const from = Math.max(0, at[0] - 70);
  const end = at[0] + at[1];
  return [from ? '…' : '', text.slice(from, at[0]), h('mark', {}, text.slice(at[0], end)), text.slice(end, end + 130), text.length > end + 130 ? '…' : ''];
}

async function searchText(query, results, isCurrent) {
  const status = h('p', { class: 'muted', role: 'status' }, tr('Мәтін жүктелуде…', 'Загружаем текст…'));
  results.append(status);
  const all = await loadAllSurahs((p) => {
    if (isCurrent()) status.textContent = tr(`Мәтін жүктелуде: ${Math.round(p * 100)}%`, `Загружаем текст: ${Math.round(p * 100)}%`);
  });
  if (!isCurrent()) return;
  const arabic = isArabic(query);
  const words = (arabic ? foldArabic(query) : fold(query)).split(' ').filter(Boolean);
  if (!words.length) return;
  const found = [];
  all.forEach((surah, i) => surah[arabic ? 'ar' : state.lang].forEach((text, j) => {
    const folded = arabic ? foldArabic(text) : fold(text);
    if (words.every((w) => folded.includes(w))) found.push([i + 1, j + 1, text]);
  }));
  status.textContent = found.length
    ? tr(`Табылған аяттар: ${found.length}`, `Найдено аятов: ${found.length}`) + (found.length > LIMIT ? tr(`. Алғашқы ${LIMIT} көрсетілді.`, `. Показаны первые ${LIMIT}.`) : '')
    : tr('Аяттардан ештеңе табылмады. Басқа сөзбен іздеп көріңіз.', 'В аятах ничего не найдено. Попробуйте другое слово.');
  results.append(h('div', { class: 'list' }, found.slice(0, LIMIT).map(([s, a, text]) =>
    link(`#/quran/${s}/${a}`, { class: 'row' },
      h('span', { class: 'row-text' }, h('strong', {}, refTitle(s, a)),
        h('span', { class: arabic ? 'arabic small' : 'translation', lang: arabic && 'ar', dir: arabic && 'rtl' }, arabic ? text : highlight(text, words)))))));
}

export default async function quran({ params }) {
  let tab = params[0] === 'juz' ? 'juz' : 'surah';
  let ticket = 0;
  let timer;
  const body = h('div', {});
  const input = h('input', {
    type: 'search', class: 'field', placeholder: tr('Сүре, сөз немесе 2:255', 'Сура, слово или 2:255'),
    'aria-label': tr('Құраннан іздеу', 'Поиск по Корану'), autocomplete: 'off', maxlength: 80,
    input: () => {
      clearTimeout(timer);
      timer = setTimeout(draw, 250);
    },
  });

  const tabs = () => h('div', { class: 'segmented', role: 'group', 'aria-label': tr('Тізім түрі', 'Вид списка') },
    [['surah', tr('Сүрелер', 'Суры')], ['juz', tr('Паралар', 'Джузы')]].map(([key, label]) =>
      h('button', { type: 'button', 'aria-pressed': String(tab === key), click: () => {
        tab = key;
        draw();
      } }, label)));

  function draw() {
    const mine = ++ticket;
    const query = input.value.trim();
    if (!query) {
      body.replaceChildren(tabs(), h('div', { class: 'list columns' }, tab === 'surah' ? index.surahs.map(surahRow) : index.juzs.map(juzRow)));
      return;
    }
    const ref = /^(\d{1,3})\s*[:\s.-]\s*(\d{1,3})$/.exec(query);
    if (ref) {
      const [s, a] = parseRef(`${ref[1]}:${ref[2]}`);
      body.replaceChildren(refExists(s, a)
        ? h('div', { class: 'list' }, link(`#/quran/${s}/${a}`, { class: 'row' }, icon('book'), h('span', { class: 'row-text' }, h('strong', {}, refTitle(s, a)))))
        : empty('search', tr('Мұндай аят жоқ', 'Такого аята нет'), s >= 1 && s <= 114 ? `${surahName(s)}: ${ayahs(index.surahs[s - 1].count)}` : tr('Құранда 114 сүре бар.', 'В Коране 114 сур.')));
      return;
    }
    const needle = fold(query).replace(/ /g, '');
    const matches = index.surahs.map((x, i) => [x, i]).filter(([x, i]) =>
      String(i + 1) === query || (needle && [x.kk, x.ru].some((name) => fold(name).replace(/ /g, '').includes(needle))) || (isArabic(query) && foldArabic(x.ar).includes(foldArabic(query))));
    const results = h('div', { class: 'stack' }, matches.length > 0 && h('div', { class: 'list' }, matches.map(([x, i]) => surahRow(x, i))));
    body.replaceChildren(results);
    if (query.length > 2) {
      searchText(query, results, () => mine === ticket).catch(() => {
        if (mine === ticket) results.append(h('p', { class: 'muted' }, tr('Мәтін жүктелмеді. Интернетті тексеріңіз.', 'Текст не загрузился. Проверьте интернет.')));
      });
    } else if (!matches.length) {
      results.append(h('p', { class: 'muted' }, tr('Кемінде 3 әріп жазыңыз.', 'Введите хотя бы 3 буквы.')));
    }
  }
  draw();
  return {
    title: tr('Құран', 'Коран'),
    node: h('div', { class: 'stack' },
      h('header', { class: 'page-head' }, h('h1', {}, tr('Құран Кәрім', 'Священный Коран'))),
      h('div', { class: 'search' }, icon('search'), input), body),
    destroy: () => {
      ticket = -1;
      clearTimeout(timer);
    },
  };
}
