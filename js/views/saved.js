import { empty, h, link } from '../dom.js';
import { getAyah, parseRef, refExists } from '../data.js';
import { ayahs, tr } from '../i18n.js';
import { printButton } from '../print.js';
import { state } from '../store.js';
import { ayahBrowser, ayahSheet } from './shared.js';

export default async function saved({ refresh }) {
  const title = tr('Бетбелгілер', 'Закладки');
  const items = await Promise.all(state.bookmarks.filter((r) => refExists(...parseRef(r))).map(getAyah));
  const head = h('header', { class: 'page-head' }, h('h1', {}, title), items.length > 0 && h('p', { class: 'muted' }, ayahs(items.length)));
  if (!items.length) {
    return { title, node: h('div', { class: 'stack' }, head,
      empty('bookmark', tr('Әзірге бос', 'Пока пусто'), tr('Оқып отырып, аяттың жанындағы бетбелгіні басыңыз.', 'Во время чтения нажмите на закладку рядом с аятом.'), link('#/quran', { class: 'btn' }, tr('Құранды ашу', 'Открыть Коран')))) };
  }
  const browser = ayahBrowser({ changed: () => refresh() });
  browser.load(items);
  const drop = ayahSheet(items, { name: title, title, lines: [ayahs(items.length)] });
  return { title, destroy: drop, node: h('div', { class: 'stack' }, head, h('div', { class: 'two' }, browser.panel, h('div', { class: 'stack side' }, browser.list, printButton()))) };
}
