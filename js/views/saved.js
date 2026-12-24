import { empty, h, link } from '../dom.js';
import { getAyah, parseRef, refExists, refTitle } from '../data.js';
import { tr } from '../i18n.js';
import { state } from '../store.js';
import { ayahActions } from './shared.js';

export default async function saved({ refresh }) {
  const title = tr('Сақталған аяттар', 'Закладки');
  const items = await Promise.all(state.bookmarks.filter((r) => refExists(...parseRef(r))).map(getAyah));
  return {
    title,
    node: h('div', { class: 'stack' },
      h('header', { class: 'page-head' }, h('h1', {}, title)),
      items.length
        ? items.map((x) => h('article', { class: 'ayah' },
          h('p', { class: 'arabic', lang: 'ar', dir: 'rtl' }, x.ar),
          h('p', { class: 'translation' }, x.text),
          h('footer', { class: 'actions' }, link(`#/quran/${x.s}/${x.a}`, { class: 'ref' }, refTitle(x.s, x.a)), ayahActions(x, () => refresh()))))
        : empty('bookmark', tr('Әзірге бос', 'Пока пусто'), tr('Оқып отырып, аяттың жанындағы бетбелгіні басыңыз.', 'Во время чтения нажмите на закладку рядом с аятом.'), link('#/quran', { class: 'btn' }, tr('Құранды ашу', 'Открыть Коран')))),
  };
}
