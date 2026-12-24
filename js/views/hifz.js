import { h, icon, link, ringDial } from '../dom.js';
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

function review(panel, refs, finish) {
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
    const button = (kind, click, ...kids) => h('button', { type: 'button', class: `btn ${kind}`, click }, kids);
    panel.replaceChildren(
      h('div', { class: 'review-head' }, h('strong', {}, refTitle(x.s, x.a)), h('span', { class: 'counter-total' }, `${i + 1} / ${refs.length}`)),
      h('div', { class: 'recite-text' },
        h('p', { class: 'arabic', lang: 'ar', dir: 'rtl' }, open ? x.ar : `${words.slice(0, Math.min(2, words.length - 1)).join(' ')} …`),
        open ? h('p', { class: 'translation' }, x.text) : h('p', { class: 'counter-hint' }, tr('Аятты жатқа айтып, содан кейін тексеріңіз', 'Прочитайте аят наизусть, затем проверьте себя'))),
      h('div', { class: 'panel-buttons' }, open
        ? [button('clear', () => answer(false), icon('reset'), tr('Қайталау керек', 'Повторить ещё')), button('light', () => answer(true), icon('check'), tr('Білемін', 'Знаю'))]
        : [button('clear', () => play(x.s, x.a, x.a), icon('play'), tr('Тыңдау', 'Слушать')), button('light', () => show(true), tr('Аятты көрсету', 'Показать аят'))]));
  };
  show(false);
}

export default async function hifz({ refresh }) {
  const title = tr('Құран жаттау', 'Заучивание Корана');
  const now = today();
  const refs = Object.keys(state.hifz).filter((r) => refExists(...parseRef(r))).sort(order);
  const due = refs.filter((r) => state.hifz[r].due <= now);
  const learned = refs.filter((r) => state.hifz[r].level >= 4).length;
  const panel = h('section', { class: 'hero panel', 'data-sky': 'day' });
  const page = (...side) => ({ title, node: h('div', { class: 'stack' }, h('header', { class: 'page-head' }, h('h1', {}, title)), h('div', { class: 'two' }, panel, h('div', { class: 'stack side' }, side))) });
  const { node: dial, fill } = ringDial('div', {}, h('span', { class: 'bead-number' }, due.length), h('span', { class: 'bead-goal' }, tr('бүгін қайталанады', 'повторить сегодня')));

  if (!refs.length) {
    panel.append(h('div', { class: 'panel-title' }, h('h2', {}, tr('Жаттайтын аят қосыңыз', 'Добавьте аяты для заучивания'))), dial,
      h('p', { class: 'counter-hint' }, tr('Оқу бетінде аяттың жанындағы қабаттар белгісін басыңыз. Қолданба ол аятты 1, 2, 4, 7, 15, 30 және 60 күннен кейін қайталатады.', 'На странице чтения нажмите значок слоёв рядом с аятом. Приложение напомнит повторить его через 1, 2, 4, 7, 15, 30 и 60 дней.')),
      h('div', { class: 'panel-buttons' }, link('#/quran/112', { class: 'btn light' }, tr('Әл-Ихлас сүресінен бастау', 'Начать с суры Аль-Ихлас'))));
    return page(shortSurahs());
  }

  const next = refs.map((r) => state.hifz[r].due).sort()[0];
  fill(learned / refs.length);
  panel.append(
    h('div', { class: 'panel-title' }, h('h2', {}, due.length ? tr('Қайталау уақыты келді', 'Пора повторить') : tr('Бүгін қайталайтын аят жоқ', 'На сегодня повторений нет')),
      due.length === 0 && h('p', {}, tr(`Келесі қайталау: ${formatDate(next)}`, `Следующее повторение: ${formatDate(next)}`))), dial,
    h('p', { class: 'counter-hint' }, tr(`Берік жатталғаны: ${learned} / ${refs.length}`, `Закреплено: ${learned} из ${refs.length}`)),
    h('div', { class: 'panel-buttons' }, due.length
      ? h('button', { type: 'button', class: 'btn light', click: () => review(panel, due, refresh) }, tr('Қайталауды бастау', 'Начать повторение'))
      : link('#/quran', { class: 'btn light' }, icon('plus'), tr('Жаңа аят қосу', 'Добавить аяты'))));

  return page(h('div', { class: 'list' }, refs.map((r) => {
    const [s, a] = parseRef(r);
    return link(`#/quran/${s}/${a}`, { class: 'row' },
      h('span', { class: 'row-text' }, h('strong', {}, refTitle(s, a)), h('span', { class: 'muted' }, state.hifz[r].due <= now ? tr('Бүгін қайталанады', 'Повторить сегодня') : tr(`Келесі қайталау: ${formatDate(state.hifz[r].due)}`, `Следующее повторение: ${formatDate(state.hifz[r].due)}`))),
      h('span', { class: 'level', role: 'img', 'aria-label': `${state.hifz[r].level}/6` }, h('span', { style: { width: `${(state.hifz[r].level / 6) * 100}%` } })));
  })), shortSurahs());
}
