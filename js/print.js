import { h, icon, ornament } from './dom.js';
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

function place(node, name) {
  node.dataset.name = name;
  holder.replaceChildren(node);
  return () => node.remove();
}

export const printButton = () => h('button', { type: 'button', class: 'btn quiet no-print', click: () => print() }, icon('download'), tr('Басып шығару / PDF', 'Печать / PDF'));

const header = ({ title, lines, side, note }) =>
  h('header', { class: 'paper-head' }, ornament(), ornament('end'),
    h('img', { src: 'icons/icon-192.png', alt: '' }),
    h('div', { class: 'paper-title' }, h('h1', {}, title), lines.filter(Boolean).map((line) => h('p', {}, line))),
    h('div', { class: 'paper-place' }, side, h('span', {}, note || APP_NAME)));

const footer = (notes) => h('footer', {}, h('p', {}, notes), h('strong', {}, SITE));
const arabic = (text, className = 'paper-ar') => h('p', { class: className, lang: 'ar', dir: 'rtl' }, text);

export const setSheet = ({ name, title, place: city, period, hijri, head, rows, boxes = [], notes }) => place(
  h('article', { class: 'paper paper-page' },
    header({ title, lines: [period, hijri], side: h('strong', {}, city) }),
    h('table', { class: 'paper-table' },
      h('thead', {}, h('tr', {}, head.map(({ text, main }) => h('th', { class: main && 'main' }, text)))),
      h('tbody', {}, rows.map(({ cells, mark }) => h('tr', { class: mark }, cells.map((cell, i) => h('td', { class: head[i].main && 'main' }, cell)))))),
    boxes.length > 0 && h('div', { class: 'paper-boxes' }, boxes.map((box) => h('section', {},
      h('h2', {}, box.title), box.arabic && arabic(box.arabic), h('p', {}, box.text)))),
    footer(notes)), name);

export const setText = ({ name, title, lines, side, opening, items, notes }) => place(
  h('article', { class: 'paper' },
    header({ title, lines, side: side && h('strong', { class: 'paper-name', lang: 'ar', dir: 'rtl' }, side) }),
    h('table', { class: 'paper-flow' },
      h('thead', {}, h('tr', {}, h('td', {}))),
      h('tbody', {},
        opening && h('tr', {}, h('td', {}, h('div', { class: 'paper-opening' }, arabic(opening.ar), opening.text && h('p', {}, opening.text)))),
        items.map((x) => h('tr', {}, h('td', {}, h('div', { class: `paper-item${x.ar && (x.text || x.translit) ? '' : ' single'}` },
          h('span', { class: 'paper-number' }, x.mark),
          (x.text || x.translit || x.title) && h('div', {}, x.title && h('strong', {}, x.title), x.text && h('p', {}, x.text), x.translit && h('p', { class: 'paper-translit' }, x.translit)),
          x.ar && arabic(x.ar)))))),
      h('tfoot', {}, h('tr', {}, h('td', {}, h('div', { class: 'paper-foot' }, h('span', {}, notes), h('strong', {}, SITE))))))), name);

export const setCards = ({ name, title, lines, items, notes }) => place(
  h('article', { class: 'paper paper-page' }, header({ title, lines }),
    h('div', { class: 'paper-cards' }, items.map((x, i) => h('div', {}, h('span', { class: 'paper-number' }, i + 1),
      h('span', { class: 'paper-label' }, h('strong', {}, x.name), h('small', {}, x.short)), h('span', { class: `paper-ar${x.ar.length > 24 ? ' long' : ''}`, lang: 'ar', dir: 'rtl' }, x.ar)))),
    footer(notes)), name);

const LEAF_AREA = 392000;
const HEADING = 170;
const letters = (nodes) => nodes.reduce((sum, node) => sum + node.textContent.replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed]/g, '').length + (node.className === 'leaf-surah' ? HEADING : 0), 0);
const leafSize = (nodes) => Math.min(26, Math.sqrt(LEAF_AREA / letters(nodes))).toFixed(1);

export const setLeaf = ({ name, head, body, page }) => place(
  h('article', { class: 'paper paper-page paper-leaf' }, h('div', { class: 'paper-frame' }, h('header', {}, head), h('div', { class: 'paper-body', lang: 'ar', dir: 'rtl', style: { 'font-size': `${leafSize(body)}pt` } }, h('div', {}, body)), h('footer', {}, h('span', {}, APP_NAME), h('strong', {}, page), h('span', {}, SITE)))), name);
