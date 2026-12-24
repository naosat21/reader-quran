import { empty, h, icon, link, toast } from './dom.js';
import { desktop, setFocus } from './chrome.js';
import { syncClock } from './clock.js';
import { loadIndex } from './data.js';
import { APP_NAME, duration, tr } from './i18n.js';
import './install.js';
import { initPlayer } from './player.js';
import { drawSidebar, initShortcuts } from './sidebar.js';
import { state } from './store.js';
import { loadHijri } from './time.js';
import home from './views/home.js';

const names = ['azkar', 'calendar', 'duas', 'hifz', 'khatm', 'namaz', 'names', 'prayer', 'qibla', 'quran', 'ramadan', 'saved', 'screen', 'settings', 'sources', 'tasbih'];
const lazy = (name) => () => import(`./views/${name}.js`).then((module) => module.default);
const VIEWS = {
  '': async () => home,
  page: lazy('mushaf'),
  ...Object.fromEntries(names.map((name) => [name, lazy(name)])),
};
const openReader = lazy('reader');
const TABS = [
  ['', 'home', 'Басты', 'Главная', ['']],
  ['quran', 'book', 'Құран', 'Коран', ['quran', 'page', 'saved', 'khatm', 'hifz']],
  ['prayer', 'clock', 'Намаз', 'Намаз', ['prayer', 'ramadan', 'qibla', 'calendar', 'namaz', 'screen']],
  ['tasbih', 'beads', 'Тәсбих', 'Тасбих', ['tasbih', 'azkar', 'duas', 'names']],
  ['settings', 'grid', 'Мәзір', 'Ещё', ['settings', 'sources']],
];
const CLOCK_CHECK = 30 * 60000;
const main = document.getElementById('main');
const tabs = document.getElementById('tabs');
const rail = document.getElementById('rail');
const loading = document.getElementById('loading');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const scrolls = new Map();
let current = null;
let ticket = 0;
let step = 0;
let latest = 0;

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
  document.querySelector('meta[name="theme-color"]').content = state.theme === 'dark' ? '#0b0b0c' : '#f6f6f3';
}

function reloadOutdated(error) {
  if (!(error instanceof SyntaxError)) return false;
  try {
    if (Date.now() - Number(sessionStorage.getItem('reloaded')) < 60000) return false;
    sessionStorage.setItem('reloaded', String(Date.now()));
  } catch {
    return false;
  }
  location.reload();
  return true;
}

const failure = () => ({
  title: tr('Қате', 'Ошибка'),
  node: empty('book', tr('Бет ашылмады', 'Страница не открылась'), tr('Интернетті тексеріп, қайталап көріңіз.', 'Проверьте интернет и попробуйте ещё раз.'),
    h('button', { type: 'button', class: 'btn', click: () => render() }, tr('Қайталау', 'Повторить'))),
});

const missing = () => ({
  title: tr('Бет табылмады', 'Страница не найдена'),
  node: empty('search', tr('Бет табылмады', 'Страница не найдена'), tr('Сілтеме қате болуы мүмкін.', 'Возможно, ссылка неверна.'), link('#/', { class: 'btn' }, tr('Басты бет', 'На главную'))),
});

function direction(name, params) {
  const known = history.state?.step;
  const root = !params.some(Boolean) && TABS.some((t) => t[0] === name);
  const back = known !== undefined && known < step;
  if (known === undefined) {
    latest = step + 1;
    history.replaceState({ step: latest }, '');
  }
  step = known ?? latest;
  return back ? 'back' : root ? 'tab' : 'forward';
}

async function render(keepScroll = false) {
  const mine = ++ticket;
  const [name, ...params] = route();
  const motion = keepScroll ? 'none' : direction(name, params);
  const load = name === 'quran' && /^\d+$/.test(params[0] || '') ? openReader : Object.hasOwn(VIEWS, name) ? VIEWS[name] : null;
  const refresh = (position) => {
    if (Number.isInteger(position)) history.replaceState(history.state, '', `#/${name}/${params[0]}/${position}`);
    return render(true);
  };
  applyAppearance();
  drawTabs(name);
  drawSidebar(rail, name, () => render(true));
  const slow = setTimeout(() => loading.classList.add('on'), 180);
  let result;
  try {
    result = (load && await (await load())({ params, refresh })) || missing();
  } catch (error) {
    console.error(error);
    if (reloadOutdated(error)) return;
    result = failure();
  }
  clearTimeout(slow);
  if (mine !== ticket) {
    result.destroy?.();
    return;
  }
  loading.classList.remove('on');
  const top = keepScroll ? scrollY : motion === 'back' ? scrolls.get(step) || 0 : 0;
  const swap = () => {
    current?.destroy?.();
    current = result;
    if (load !== openReader && name !== 'page') setFocus(false);
    main.dataset.view = name || 'home';
    main.replaceChildren(result.node);
    document.title = `${result.title} – ${APP_NAME}`;
    window.scrollTo({ top, behavior: 'instant' });
    result.mounted?.();
  };
  if (document.startViewTransition && !reduced.matches && motion !== 'none' && current && !document.hidden) {
    document.documentElement.dataset.motion = motion;
    main.style.viewTransitionName = 'page';
    const transition = document.startViewTransition(swap);
    transition.ready.catch(() => {});
    transition.finished.catch(() => {}).finally(() => {
      if (mine === ticket) main.style.viewTransitionName = '';
    });
  } else swap();
  if (!keepScroll) main.focus({ preventScroll: true });
}

async function checkClock() {
  const result = await syncClock();
  if (!result?.changed) return;
  const [name, id] = route();
  if (name !== 'page' && !(name === 'quran' && id)) render(true);
  if (!result.wrong) return;
  const gap = duration(Math.round(Math.abs(result.shift) / 60000));
  toast(result.shift < 0 ? tr(`Құрылғы сағаты ${gap} алда. Сайт дәл уақытты көрсетеді.`, `Часы устройства спешат на ${gap}. На сайте показано точное время.`)
    : tr(`Құрылғы сағаты ${gap} артта. Сайт дәл уақытты көрсетеді.`, `Часы устройства отстают на ${gap}. На сайте показано точное время.`), 7000);
}

function trackScroll() {
  let timer;
  addEventListener('scroll', () => {
    clearTimeout(timer);
    const at = step;
    timer = setTimeout(() => at === step && scrolls.set(at, scrollY), 90);
  }, { passive: true });
}

async function boot() {
  applyAppearance();
  history.scrollRestoration = 'manual';
  try {
    await Promise.all([loadIndex(), loadHijri()]);
  } catch {
    main.replaceChildren(empty('book', tr('Қолданба жүктелмеді', 'Приложение не загрузилось'), tr('Интернетті тексеріңіз.', 'Проверьте интернет.'),
      h('button', { type: 'button', class: 'btn', click: () => location.reload() }, tr('Қайталау', 'Повторить'))));
    return;
  }
  initPlayer(document.getElementById('player'));
  trackScroll();
  initShortcuts();
  desktop.addEventListener('change', () => render(true));
  addEventListener('hashchange', () => {
    document.querySelectorAll('dialog.sheet[open]').forEach((d) => d.close());
    render();
  });
  await render();
  checkClock();
  setInterval(checkClock, CLOCK_CHECK);
  document.addEventListener('visibilitychange', () => document.hidden || checkClock());
  setTimeout(() => ['reader', 'mushaf', ...names].forEach((name) => lazy(name)().catch(() => {})), 300);
  if (!state.onboarded && !route()[0]) {
    const { onboard } = await import('./views/onboarding.js');
    await onboard(() => render(true));
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
}

boot();
