import { h, icon, iconButton, link, segmented } from './dom.js';
import { pageOf } from './data.js';
import { desktop } from './chrome.js';
import { duration, prayerName, tr } from './i18n.js';
import { openPalette } from './palette.js';
import { current, playPause } from './player.js';
import { nextPrayer } from './prayer.js';
import { SECTIONS } from './sections.js';
import { save, state } from './store.js';
import { skyAt } from './views/sun.js';

const GROUPS = [
  [null, ['']],
  [['Оқу', 'Чтение'], ['quran', 'page/1', 'saved', 'hifz', 'khatm']],
  [['Құлшылық', 'Поклонение'], ['prayer', 'ramadan', 'qibla', 'calendar', 'tasbih', 'duas']],
];
const byPath = new Map(SECTIONS.map((s) => [s[0], s]));
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

const nextLink = link('#/prayer', { class: 'rail-next', hidden: true });

async function updateNext() {
  if (!state.place || !desktop.matches || document.hidden) {
    nextLink.hidden = !state.place;
    return;
  }
  try {
    const next = await nextPrayer(state.place);
    const left = Math.ceil(next.left / 60);
    nextLink.setAttribute('aria-label', `${prayerName(next.key)} ${next.time}, ${duration(left)}`);
    nextLink.dataset.sky = skyAt(next.times, next.now.minutes);
    nextLink.replaceChildren(h('span', {}, prayerName(next.key)), h('span', {}, next.time), h('strong', {}, `−${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`));
    nextLink.hidden = false;
  } catch {
    nextLink.hidden = true;
  }
}

export function drawSidebar(node, name, changed) {
  const change = (patch) => {
    save(patch);
    changed();
  };
  const item = (path) => {
    const [, symbol, kk, ru] = byPath.get(path);
    const page = path === 'page/1' && state.last ? pageOf(state.last.s, state.last.a) : 1;
    const active = path.split('/')[0] === name;
    return link(path === 'page/1' ? `#/page/${page}` : `#/${path}`, { class: 'rail-link', 'aria-current': active && 'page' }, icon(symbol), h('span', {}, tr(kk, ru)));
  };
  const dark = state.theme === 'dark';
  node.setAttribute('aria-label', tr('Бөлімдер', 'Разделы'));
  node.replaceChildren(...[
    link('#/', { class: 'rail-brand' }, h('img', { src: 'icons/icon-192.png', width: 40, height: 40, alt: '' }), h('strong', {}, tr('Құран Кәрім', 'Священный Коран'))),
    h('button', { type: 'button', class: 'rail-search', click: openPalette }, icon('search'), h('span', { class: 'grow' }, tr('Іздеу', 'Поиск')), h('kbd', {}, isMac ? '⌘ K' : 'Ctrl K')),
    name && nextLink,
    h('nav', { class: 'rail-nav', 'aria-label': tr('Бөлімдер', 'Разделы') }, GROUPS.map(([label, paths]) => h('div', { class: 'rail-group' }, label && h('h2', {}, tr(...label)), paths.map(item)))),
    h('div', { class: 'rail-foot' }, item('settings'),
      h('div', { class: 'rail-tools' },
        segmented(tr('Тіл', 'Язык'), [['kk', 'Қаз'], ['ru', 'Рус']], state.lang, (lang) => change({ lang })),
        iconButton(dark ? 'sun' : 'moon', dark ? tr('Ашық тақырып', 'Светлая тема') : tr('Қараңғы тақырып', 'Тёмная тема'), () => change({ theme: dark ? 'light' : 'dark' })))),
  ].filter(Boolean));
  updateNext();
}

export function initShortcuts() {
  setInterval(updateNext, 20000);
  desktop.addEventListener('change', updateNext);
  addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
      e.preventDefault();
      openPalette();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea') || document.querySelector('dialog[open]')) return;
    if (e.code === 'Slash') {
      e.preventDefault();
      openPalette();
    } else if (e.code === 'Space' && current().s && !location.hash.startsWith('#/tasbih') && !e.target.closest('button, a, [role="option"]')) {
      e.preventDefault();
      playPause();
    }
  });
}
