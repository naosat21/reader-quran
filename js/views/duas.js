import { h } from '../dom.js';
import { getAyah } from '../data.js';
import { tr } from '../i18n.js';
import { printButton } from '../print.js';
import { ayahBrowser, ayahSheet } from './shared.js';

const GROUPS = [
  ['Кешірім сұрау', 'Прощение', ['7:23', '3:16', '3:147', '3:193', '23:118', '28:16', '21:87', '59:10']],
  ['Отбасы мен ата-ана', 'Семья и родители', ['17:24', '14:41', '37:100', '46:15', '71:28']],
  ['Білім мен іс', 'Знание и дела', ['20:114', '20:25', '20:26', '20:27', '20:28', '18:10', '17:80', '26:83']],
  ['Қиындық пен қорғаныс', 'Трудности и защита', ['21:83', '28:24', '10:85', '23:97', '23:98', '60:4']],
  ['Иман мен ақырет', 'Вера и вечная жизнь', ['2:201', '3:8', '3:53', '12:101', '25:65', '66:8', '2:286']],
  ['Шүкір мен береке', 'Благодарность и благодать', ['27:19', '23:29']],
];

export const DUAS = GROUPS.flatMap((group) => group[2]);

export default async function duas({ params }) {
  const title = tr('Құрандағы дұғалар', 'Дуа из Корана');
  const browser = ayahBrowser({ translit: true });
  let drop = () => {};
  let active = Math.min(GROUPS.length - 1, Math.max(0, Math.trunc(+params[0]) || 0));
  const groups = h('div', { class: 'phrases', role: 'group', 'aria-label': tr('Тақырыптар', 'Темы') }, GROUPS.map(([kk, ru, refs], i) =>
    h('button', { type: 'button', class: 'phrase-item', click: () => open(i) }, h('span', { class: 'row-text' }, h('strong', {}, tr(kk, ru))), h('small', {}, refs.length))));

  async function open(i) {
    active = i;
    const items = await Promise.all(GROUPS[i][2].map(getAyah));
    if (active !== i) return;
    browser.load(items);
    drop();
    drop = ayahSheet(items, { name: `${title}: ${tr(GROUPS[i][0], GROUPS[i][1])}`, title, lines: [tr(GROUPS[i][0], GROUPS[i][1])], translit: true });
    [...groups.children].forEach((item, n) => item.setAttribute('aria-pressed', String(n === i)));
    if (groups.isConnected) history.replaceState(history.state, '', `#/duas/${i}`);
  }
  await open(active);
  return {
    title,
    node: h('div', { class: 'stack' },
      h('header', { class: 'page-head' }, h('h1', {}, title), h('p', { class: 'muted' }, tr('Дұға мәтіні аяттың ішінде келеді, сондықтан аят толық берілген.', 'Дуа приведены внутри аятов, поэтому аяты даны полностью.'))),
      h('div', { class: 'two' }, browser.panel, h('div', { class: 'stack side' }, groups, browser.list, printButton()))),
    destroy: () => {
      active = -1;
      drop();
    },
  };
}
