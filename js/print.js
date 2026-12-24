import { h, ornament } from './dom.js';
import { APP_NAME, tr } from './i18n.js';

const SITE = 'reader-quran-kz.vercel.app';
const holder = h('div', { id: 'print' });
let screenTitle = '';

document.body.append(holder);
addEventListener('beforeprint', () => {
  const name = holder.firstElementChild?.dataset.name;
  if (!name) return;
  screenTitle = document.title;
  document.title = name;
});
addEventListener('afterprint', () => {
  if (screenTitle) document.title = screenTitle;
  screenTitle = '';
});

export function setSheet({ name, title, place, period, hijri, head, rows, boxes = [], notes }) {
  const node = h('article', { class: 'paper', 'data-name': name },
    h('header', { class: 'paper-head' }, ornament(), ornament('end'),
      h('img', { src: 'icons/icon-192.png', alt: '' }),
      h('div', { class: 'paper-title' }, h('h1', {}, title), h('p', {}, period), h('p', {}, hijri)),
      h('div', { class: 'paper-place' }, h('strong', {}, place), h('span', {}, APP_NAME))),
    h('table', {},
      h('thead', {}, h('tr', {}, head.map(({ text, main }) => h('th', { class: main && 'main' }, text)))),
      h('tbody', {}, rows.map(({ cells, mark }) => h('tr', { class: mark }, cells.map((cell, i) => h('td', { class: head[i].main && 'main' }, cell)))))),
    boxes.length > 0 && h('div', { class: 'paper-boxes' }, boxes.map((box) => h('section', {},
      h('h2', {}, box.title), box.arabic && h('p', { class: 'paper-ar', lang: 'ar', dir: 'rtl' }, box.arabic), h('p', {}, box.text)))),
    h('footer', {}, h('p', {}, notes), h('strong', {}, SITE)));
  node.setAttribute('aria-label', tr('Басып шығаруға арналған парақ', 'Лист для печати'));
  holder.replaceChildren(node);
  return () => node.remove();
}
