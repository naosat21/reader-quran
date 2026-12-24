import { h, icon } from './dom.js';
import { readHref, refExists, refTitle } from './data.js';
import { ayahs, tr } from './i18n.js';
import { fold, matchSurahs, parseQuery } from './search.js';
import { SECTIONS } from './sections.js';

const LIMIT = 7;
let opened = false;

function find(query) {
  const sections = SECTIONS.map(([path, name, kk, ru]) => [`#/${path}`, name, tr(kk, ru), '']);
  if (!query) return sections;
  const ref = parseQuery(query);
  if (ref) return refExists(...ref) ? [[`#/quran/${ref.join('/')}`, 'book', refTitle(...ref), '']] : [];
  const needle = fold(query);
  return [
    ...matchSurahs(query).slice(0, LIMIT).map(([surah, i]) => [readHref(i + 1), 'book', `${i + 1}. ${tr(surah.kk, surah.ru)}`, ayahs(surah.count)]),
    ...sections.filter((s) => needle && fold(s[2]).includes(needle)),
    ...(query.length > 2 ? [[`#/quran/search/${encodeURIComponent(query)}`, 'search', tr(`Аяттардан іздеу: «${query}»`, `Искать в аятах: «${query}»`), '']] : []),
  ];
}

export function openPalette() {
  if (opened || document.querySelector('dialog[open]')) return;
  opened = true;
  let active = 0;
  let items = [];
  const list = h('div', { class: 'palette-list', role: 'listbox', id: 'palette-list', 'aria-label': tr('Нәтижелер', 'Результаты') });
  const input = h('input', {
    type: 'text', class: 'palette-input', maxlength: 80, autocomplete: 'off', spellcheck: 'false', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'palette-list',
    placeholder: tr('Сүре, бөлім, сөз немесе 2:255', 'Сура, раздел, слово или 2:255'), 'aria-label': tr('Іздеу', 'Поиск'), input: () => draw(),
  });
  const dialog = h('dialog', { class: 'palette', 'aria-label': tr('Іздеу', 'Поиск') },
    h('div', { class: 'palette-head' }, icon('search'), input, h('kbd', {}, 'Esc')), list,
    h('footer', { class: 'palette-foot' },
      h('span', {}, h('kbd', {}, '↑'), h('kbd', {}, '↓'), tr('таңдау', 'выбор')),
      h('span', {}, h('kbd', {}, 'Enter'), tr('ашу', 'открыть')),
      h('span', {}, h('kbd', {}, tr('Бос орын', 'Пробел')), tr('аудио', 'аудио'))));

  const go = (href) => {
    dialog.close();
    location.hash = href;
  };
  const select = (i) => {
    active = (i + items.length) % items.length;
    [...list.children].forEach((el, n) => el.setAttribute('aria-selected', String(n === active)));
    list.children[active]?.scrollIntoView({ block: 'nearest' });
    input.setAttribute('aria-activedescendant', `palette-${active}`);
  };
  function draw() {
    items = find(input.value.trim());
    if (!items.length) {
      list.replaceChildren(h('p', { class: 'muted pad' }, tr('Ештеңе табылмады', 'Ничего не найдено')));
      return;
    }
    list.replaceChildren(...items.map(([href, name, text, note], i) => h('button', {
      type: 'button', role: 'option', tabindex: -1, id: `palette-${i}`, click: () => go(href), pointermove: () => active !== i && select(i),
    }, icon(name), h('span', { class: 'grow' }, text), note && h('span', { class: 'muted' }, note))));
    select(0);
  }
  dialog.addEventListener('keydown', (e) => {
    if (!items.length || e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      select(active + (e.key === 'ArrowDown' ? 1 : -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(items[active][0]);
    }
  });
  dialog.addEventListener('click', (e) => e.target === dialog && dialog.close());
  dialog.addEventListener('close', () => {
    opened = false;
    dialog.remove();
  });
  document.body.append(dialog);
  dialog.showModal();
  draw();
}
