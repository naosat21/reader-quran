import { empty, h, icon, link } from '../dom.js';
import { getAyah, index, parseRef, refExists, refTitle } from '../data.js';
import { ayahs, formatDate, tr } from '../i18n.js';
import { today } from '../prayer.js';
import { play } from '../player.js';
import { save, state } from '../store.js';
import { addDays } from '../time.js';

const INTERVALS = [1, 2, 4, 7, 15, 30, 60];
const order = (a, b) => {
  const [x, y] = [parseRef(a), parseRef(b)];
  return x[0] - y[0] || x[1] - y[1];
};

const shortSurahs = () => h('section', { class: 'card stack' }, h('h2', {}, tr('Қысқа сүрелер', 'Короткие суры')),
  h('div', { class: 'often' }, Array.from({ length: 12 }, (_, i) => 114 - i).map((s) => link(`#/quran/${s}`, { class: 'often-item' },
    h('span', { class: 'surah-ar', lang: 'ar', dir: 'rtl' }, index.surahs[s - 1].ar), h('strong', {}, index.surahs[s - 1][state.lang]), h('span', { class: 'muted' }, ayahs(index.surahs[s - 1].count))))));

function review(refs, finish) {
  const box = h('div', { class: 'stack' });
  let i = 0;
  const show = async (open) => {
    if (i >= refs.length) {
      finish();
      return;
    }
    const ref = refs[i];
    const x = await getAyah(ref);
    const answer = (known) => {
      const level = known ? Math.min(6, state.hifz[ref].level + 1) : 0;
      save({ hifz: { ...state.hifz, [ref]: { level, due: addDays(today(), known ? INTERVALS[level] : 1) } } });
      i += 1;
      show(false);
    };
    const words = x.ar.split(' ');
    box.replaceChildren(
      h('p', { class: 'muted center' }, `${i + 1} / ${refs.length}`),
      h('article', { class: 'ayah' },
        h('h2', {}, refTitle(x.s, x.a)),
        h('p', { class: 'arabic', lang: 'ar', dir: 'rtl' }, open ? x.ar : `${words.slice(0, Math.min(2, words.length - 1)).join(' ')} …`),
        open && h('p', { class: 'translation' }, x.text),
        h('div', { class: 'buttons' },
          open
            ? [h('button', { type: 'button', class: 'btn quiet', click: () => answer(false) }, tr('Қайталау керек', 'Повторить ещё')), h('button', { type: 'button', class: 'btn', click: () => answer(true) }, icon('check'), tr('Білемін', 'Знаю'))]
            : [h('button', { type: 'button', class: 'btn quiet', click: () => play(x.s, x.a, x.a) }, icon('play'), tr('Тыңдау', 'Слушать')), h('button', { type: 'button', class: 'btn', click: () => show(true) }, tr('Аятты көрсету', 'Показать аят'))])));
  };
  show(false);
  return box;
}

export default async function hifz({ refresh }) {
  const title = tr('Құран жаттау', 'Заучивание Корана');
  const now = today();
  const refs = Object.keys(state.hifz).filter((r) => refExists(...parseRef(r))).sort(order);
  const due = refs.filter((r) => state.hifz[r].due <= now);
  const learned = refs.filter((r) => state.hifz[r].level >= 4).length;
  const head = h('header', { class: 'page-head' }, h('h1', {}, title));
  if (!refs.length) {
    return { title, node: h('div', { class: 'stack' }, head, empty('layers', tr('Жаттайтын аят қосыңыз', 'Добавьте аяты для заучивания'), tr('Оқу бетінде аяттың жанындағы қабаттар белгісін басыңыз. Қолданба ол аятты 1, 2, 4, 7, 15, 30 және 60 күннен кейін қайталатады.', 'На странице чтения нажмите значок слоёв рядом с аятом. Приложение напомнит повторить его через 1, 2, 4, 7, 15, 30 и 60 дней.'), link('#/quran/112', { class: 'btn' }, tr('Әл-Ихлас сүресінен бастау', 'Начать с суры Аль-Ихлас'))), shortSurahs()) };
  }
  const body = h('div', { class: 'stack' });
  body.append(
    h('section', { class: 'card' },
      h('div', { class: 'stats' },
        [[due.length, tr('бүгін қайталанады', 'повторить сегодня')], [refs.length, tr('барлық аят', 'всего аятов')], [learned, tr('берік жатталған', 'закреплено')]].map(([n, label]) => h('div', {}, h('strong', {}, n), h('span', { class: 'muted' }, label)))),
      due.length > 0
        ? h('button', { type: 'button', class: 'btn', click: () => body.replaceChildren(review(due, refresh)) }, tr(`Қайталауды бастау (${ayahs(due.length)})`, `Начать повторение (${ayahs(due.length)})`))
        : h('p', {}, tr('Бүгін қайталайтын аят жоқ.', 'На сегодня повторений нет.'))),
    h('div', { class: 'list' }, refs.map((r) => {
      const [s, a] = parseRef(r);
      return link(`#/quran/${s}/${a}`, { class: 'row' },
        h('span', { class: 'row-text' }, h('strong', {}, refTitle(s, a)), h('span', { class: 'muted' }, state.hifz[r].due <= now ? tr('Бүгін қайталанады', 'Повторить сегодня') : tr(`Келесі қайталау: ${formatDate(state.hifz[r].due)}`, `Следующее повторение: ${formatDate(state.hifz[r].due)}`))),
        h('span', { class: 'level', role: 'img', 'aria-label': `${state.hifz[r].level}/6` }, h('span', { style: { width: `${(state.hifz[r].level / 6) * 100}%` } })));
    })), shortSurahs());
  return { title, node: h('div', { class: 'stack' }, head, body) };
}
