import { empty, h, icon, link } from './dom.js';
import { loadIndex } from './data.js';
import { tr } from './i18n.js';
import './install.js';
import { initPlayer } from './player.js';
import { state } from './store.js';
import { loadHijri } from './time.js';
import calendar from './views/calendar.js';
import duas from './views/duas.js';
import hifz from './views/hifz.js';
import home from './views/home.js';
import khatm from './views/khatm.js';
import prayer from './views/prayer.js';
import qibla from './views/qibla.js';
import quran from './views/quran.js';
import ramadan from './views/ramadan.js';
import reader from './views/reader.js';
import saved from './views/saved.js';
import settings from './views/settings.js';
import tasbih from './views/tasbih.js';

const VIEWS = { '': home, calendar, duas, hifz, khatm, prayer, qibla, quran, ramadan, saved, settings, tasbih };
const TABS = [
  ['', 'home', 'Басты', 'Главная', ['']],
  ['quran', 'book', 'Құран', 'Коран', ['quran', 'saved', 'khatm', 'hifz']],
  ['prayer', 'clock', 'Намаз', 'Намаз', ['prayer', 'ramadan', 'qibla', 'calendar']],
  ['tasbih', 'beads', 'Тәсбих', 'Тасбих', ['tasbih', 'duas']],
  ['settings', 'grid', 'Тағы', 'Ещё', ['settings']],
];
const main = document.getElementById('main');
const tabs = document.getElementById('tabs');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let current = null;
let ticket = 0;

const route = () => location.hash.replace(/^#\/?/, '').split('/');

function drawTabs(name) {
  const active = TABS.findIndex((t) => t[4].includes(name));
  if (!tabs.children.length || tabs.dataset.lang !== state.lang) {
    tabs.dataset.lang = state.lang;
    tabs.setAttribute('aria-label', tr('Негізгі мәзір', 'Главное меню'));
    tabs.replaceChildren(h('span', { class: 'tab-pill', 'aria-hidden': 'true' }),
      ...TABS.map(([path, name, kk, ru]) => link(`#/${path}`, { class: 'tab' }, icon(name), h('span', {}, tr(kk, ru)))));
  }
  tabs.style.setProperty('--active', Math.max(0, active));
  tabs.classList.toggle('no-active', active < 0);
  tabs.querySelectorAll('.tab').forEach((tab, i) => {
    if (i === active) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  });
}

function applyAppearance() {
  const root = document.documentElement;
  root.lang = state.lang;
  root.dataset.theme = state.theme;
  root.dataset.size = state.size;
  document.querySelector('meta[name="theme-color"]').content = state.theme === 'dark' ? '#0a181c' : '#e9f1f2';
}

const failure = () => ({
  title: tr('Қате', 'Ошибка'),
  node: empty('book', tr('Бет ашылмады', 'Страница не открылась'), tr('Интернетті тексеріп, қайталап көріңіз.', 'Проверьте интернет и попробуйте ещё раз.'),
    h('button', { type: 'button', class: 'btn', click: () => render(false) }, tr('Қайталау', 'Повторить'))),
});

const missing = () => ({
  title: tr('Бет табылмады', 'Страница не найдена'),
  node: empty('search', tr('Бет табылмады', 'Страница не найдена'), tr('Сілтеме қате болуы мүмкін.', 'Возможно, ссылка неверна.'), link('#/', { class: 'btn' }, tr('Басты бет', 'На главную'))),
});

async function render(keepScroll) {
  const mine = ++ticket;
  const [name, ...params] = route();
  const view = name === 'quran' && /^\d+$/.test(params[0] || '') ? reader : Object.hasOwn(VIEWS, name) ? VIEWS[name] : null;
  const refresh = (position) => {
    if (Number.isInteger(position)) history.replaceState(null, '', `#/${name}/${params[0]}/${position}`);
    return render(true);
  };
  applyAppearance();
  drawTabs(name);
  let result;
  try {
    result = (view && await view({ params, refresh })) || missing();
  } catch (error) {
    console.error(error);
    result = failure();
  }
  if (mine !== ticket) {
    result.destroy?.();
    return;
  }
  const scroll = scrollY;
  const swap = () => {
    current?.destroy?.();
    current = result;
    main.replaceChildren(result.node);
    document.title = `${result.title} – ${tr('Құран Кәрім', 'Священный Коран')}`;
    window.scrollTo({ top: keepScroll ? scroll : 0, behavior: 'instant' });
    result.mounted?.();
  };
  if (document.startViewTransition && !reduced.matches && !keepScroll && current) {
    main.style.viewTransitionName = 'page';
    document.startViewTransition(swap).finished.catch(() => {}).finally(() => {
      if (mine === ticket) main.style.viewTransitionName = '';
    });
  } else swap();
  if (!keepScroll) main.focus({ preventScroll: true });
}

async function boot() {
  applyAppearance();
  try {
    await Promise.all([loadIndex(), loadHijri()]);
  } catch {
    main.replaceChildren(empty('book', tr('Қолданба жүктелмеді', 'Приложение не загрузилось'), tr('Интернетті тексеріңіз.', 'Проверьте интернет.'),
      h('button', { type: 'button', class: 'btn', click: () => location.reload() }, tr('Қайталау', 'Повторить'))));
    return;
  }
  initPlayer(document.getElementById('player'));
  addEventListener('hashchange', () => {
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    render(false);
  });
  await render(false);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
}

boot();
