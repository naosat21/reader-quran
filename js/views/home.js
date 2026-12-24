import { now as exact } from '../clock.js';
import { h, icon, link, ornament } from '../dom.js';
import { desktop } from '../chrome.js';
import { getAyah, readHref, refTitle, surahName } from '../data.js';
import { ayahs, days, duration, formatDate, formatHijri, prayerName, tr, untilPrayer, weekday } from '../i18n.js';
import { dayTimes, nextPrayer, nowAt, TIMES, today } from '../prayer.js';
import { state } from '../store.js';
import { addDays, currentRamadan, diffDays, minutesOf, toHijri, upcomingEvents } from '../time.js';
import { azkarName, azkarProgress, azkarTime } from './azkar.js';
import { fastingDua, isFasting, khatmCard, monthCard } from './fasting.js';
import { bookPages, dailyGoal, PAGES } from './khatm.js';
import { choosePlace } from './place.js';
import { fastingStep } from './ramadan.js';
import { ayahActions } from './shared.js';
import { clock, skyAt, sunArc } from './sun.js';

const DAILY = ['2:153', '2:186', '2:255', '3:139', '13:28', '14:7', '16:90', '16:97', '16:128', '33:41', '39:53', '40:60', '42:30', '49:10', '49:12', '49:13', '50:16', '55:60', '93:5', '94:5', '94:6', '29:45', '20:114', '23:118', '3:8', '2:201', '17:24'];
const TILES = [
  ['namaz', 'rug', 'Намаз үйрену', 'Учим намаз'],
  ['azkar', 'dawn', 'Зікірлер', 'Азкары'],
  ['duas', 'hands', 'Дұғалар', 'Дуа'],
  ['names', 'star', 'Есімдер', 'Имена'],
  ['qibla', 'compass', 'Құбыла', 'Кибла'],
  ['calendar', 'calendar', 'Күнтізбе', 'Календарь'],
  ['ramadan', 'moon', 'Ораза', 'Ораза'],
  ['page/1', 'page', 'Мұсхаф', 'Мусхаф'],
  ['hifz', 'layers', 'Жаттау', 'Заучивание'],
  ['khatm', 'target', 'Хатым', 'Хатм'],
  ['saved', 'bookmark', 'Бетбелгілер', 'Закладки'],
  ['screen', 'screen', 'Экран', 'Экран'],
];
export const dailyRef = (date) => DAILY[Math.abs(diffDays('2026-01-01', date)) % DAILY.length];

export const tiles = () =>
  h('nav', { class: 'tiles', 'aria-label': tr('Бөлімдер', 'Разделы') },
    TILES.map(([path, name, kk, ru]) => link(`#/${path}`, { class: 'tile' }, icon(name), h('span', {}, tr(kk, ru)))));

const placeChip = (refresh) => h('button', { type: 'button', class: 'hero-place', click: () => choosePlace(refresh) }, icon('pin'), state.place.name);

async function heroFocus(next) {
  const { date, minutes } = next.now;
  const r = currentRamadan(date);
  if (date >= r.start || (isFasting(r, date) && minutes >= minutesOf(next.times.maghrib))) {
    const step = fastingStep(r, date, minutes, next.times, await dayTimes(state.place, addDays(date, 1)));
    if (step) return { ...step, left: step.left * 60 - (next.now.seconds % 60), href: '#/ramadan' };
  }
  return { label: untilPrayer(next.key), time: next.time, left: next.left, sky: skyAt(next.times, minutes), href: '#/prayer' };
}

function hero(refresh, date, fasting) {
  const heading = h('div', { class: 'hero-date', 'aria-hidden': 'true' }, h('strong', {}, `${weekday(date)}, ${formatDate(date)}`), h('span', {}, formatHijri(toHijri(date))));
  const box = h('section', { class: 'hero', 'data-sky': 'night' });
  if (!state.place) {
    box.append(heading,
      h('h2', { class: 'hero-title' }, tr('Намаз уақытын көру үшін қалаңызды таңдаңыз', 'Выберите город, чтобы видеть время намаза')),
      h('p', {}, tr('Қазақстанның барлық елді мекендері және әлем қалалары бар.', 'Есть все населённые пункты Казахстана и города мира.')),
      h('button', { type: 'button', class: 'btn light', click: () => choosePlace(refresh) }, icon('pin'), tr('Қаланы таңдау', 'Выбрать город')));
    return { box, stop() {} };
  }
  let timer;
  let alive = true;
  let minute = 0;
  let shown = '';
  const sides = [ornament(), ornament('end')];
  const counter = h('span', { class: 'hero-count', 'aria-hidden': 'true' });
  const run = (end) => {
    minute = Math.floor(exact() / 60000);
    const tick = () => {
      const left = Math.round((end - exact()) / 1000);
      if (left <= 0 || Math.floor(exact() / 60000) !== minute) {
        update();
        return;
      }
      counter.replaceChildren(...clock(left));
      timer = setTimeout(tick, 1000 - (exact() % 1000) + 5);
    };
    tick();
  };
  const update = async () => {
    clearTimeout(timer);
    try {
      const next = await nextPrayer(state.place);
      const focus = await heroFocus(next);
      if (!alive) return;
      if (next.now.date !== date || (fasting && shown && shown !== focus.label)) {
        refresh();
        return;
      }
      shown = focus.label;
      box.dataset.sky = focus.sky;
      box.replaceChildren(
        ...sides, heading, placeChip(refresh),
        link(focus.href, { class: 'dial-link', 'aria-label': `${focus.label}: ${duration(Math.ceil(focus.left / 60))}, ${focus.time}` },
          sunArc(next.times, next.now.minutes, 142),
          h('span', { class: 'dial-text' },
            h('span', { class: 'hero-name' }, focus.label), counter,
            h('span', { class: 'hero-at' }, tr(`Уақыты ${focus.time}`, `Время ${focus.time}`)))),
        h('div', { class: 'hero-times' }, TIMES.map((key) =>
          h('div', { class: key === next.key && 'on' }, h('span', {}, key === 'sunrise' ? tr('Күн', 'Восход') : prayerName(key)), h('strong', {}, next.times[key])))));
      run(exact() + focus.left * 1000);
    } catch {
      if (!alive) return;
      box.replaceChildren(heading, placeChip(refresh),
        h('p', {}, tr('Намаз уақыты жүктелмеді. Интернетті тексеріңіз.', 'Время намаза не загрузилось. Проверьте интернет.')),
        h('button', { type: 'button', class: 'btn light', click: update }, tr('Қайталау', 'Повторить')));
    }
  };
  const wake = () => {
    clearTimeout(timer);
    if (!document.hidden) update();
  };
  document.addEventListener('visibilitychange', wake);
  return {
    box,
    ready: update(),
    stop() {
      alive = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
    },
  };
}

const row = (href, name, small, strong) =>
  link(href, { class: 'card continue' }, icon(name),
    h('span', { class: 'grow' }, h('span', { class: 'muted' }, small), h('strong', {}, strong)), icon('chevron'));

function suggestions(date, fasting) {
  const last = state.last || { s: 1, a: 1 };
  const list = [row(readHref(last.s, last.a), 'book', state.last ? tr('Оқуды жалғастыру', 'Продолжить чтение') : tr('Оқуды бастау', 'Начать чтение'), `${surahName(last.s)}, ${tr(`${last.a}-аят`, `аят ${last.a}`)}`)];
  if (fasting) return list;
  list.push(row('#/ramadan', 'moon', tr('Ораза кестесі', 'График оразы'), tr(`Рамазанға ${days(diffDays(date, currentRamadan(date).start))} қалды`, `До Рамадана ${days(diffDays(date, currentRamadan(date).start))}`)));
  return list;
}

async function nowCard(date, minutes, times, fasting) {
  const part = azkarTime(minutes, times);
  const greeting = minutes < 240 || minutes >= 1320 ? tr('Қайырлы түн', 'Доброй ночи') : minutes < 720 ? tr('Қайырлы таң', 'Доброе утро') : minutes < 1080 ? tr('Қайырлы күн', 'Добрый день') : tr('Қайырлы кеш', 'Добрый вечер');
  const rows = [];
  const add = (href, name, title, text, share) => rows.push(link(href, { class: 'row' }, icon(name),
    h('span', { class: 'row-text' }, h('strong', {}, title), h('span', { class: 'muted' }, text), share !== undefined && h('span', { class: 'level' }, h('span', { style: { width: `${share * 100}%` } }))),
    icon(share === 1 ? 'check' : 'chevron')));
  if (part) {
    const { done, total } = await azkarProgress(part, date);
    add(`#/azkar/${part}`, part === 'morning' ? 'dawn' : 'moon', azkarName(part), done === total ? tr('Бүгін аяқталды', 'На сегодня завершены') : done ? tr(`${done} / ${total} айтылды`, `Прочитано ${done} из ${total}`) : tr(`${total} зікір, шамамен 10 минут`, `${total} зикров, около 10 минут`), done / total);
  }
  else if (minutes >= 240 && minutes < 1320) add('#/azkar/after', 'beads', azkarName('after'), tr('Парыз намаздан соң айтылады', 'Читают после обязательного намаза'));
  if (new Date(date).getUTCDay() === 5) add(readHref(18), 'book', tr('Әл-Кәһф сүресі', 'Сура Аль-Кахф'), tr('Жұма күні оқылады', 'Читают в пятницу'));
  const due = Object.values(state.hifz).filter((x) => x.due <= date).length;
  if (due) add('#/hifz', 'layers', tr('Жаттауды қайталау', 'Повторить заученное'), tr(`Бүгін ${ayahs(due)}`, `Сегодня ${ayahs(due)}`));
  if (!fasting && state.khatm && state.khatm.page < PAGES) {
    const { goal, rest } = dailyGoal(state.khatm, date);
    add('#/khatm', 'target', tr('Хатымның бүгінгі үлесі', 'Хатм на сегодня'), rest ? tr(`${bookPages(rest)} қалды`, `Осталось: ${bookPages(rest)}`) : tr('Оқылды', 'Прочитано'), goal ? (goal - rest) / goal : 1);
  }
  return rows.length > 0 && h('section', { class: 'card now-card' }, h('h2', {}, greeting), h('div', { class: 'picks' }, rows));
}

const events = (date) => h('section', { class: 'card' },
  h('h2', {}, tr('Алдағы атаулы күндер', 'Ближайшие даты')),
  h('div', { class: 'mini-list' }, upcomingEvents(date, 5).map((e) => h('div', {},
    h('span', { class: 'grow' }, h('strong', {}, tr(...e.name)), h('span', { class: 'muted' }, formatDate(e.night ? addDays(e.date, -1) : e.date))),
    h('span', { class: 'time small' }, e.date === date ? tr('Бүгін', 'Сегодня') : days(diffDays(date, e.date)))))));

export default async function home({ refresh }) {
  const date = today();
  const ref = dailyRef(date);
  const r = currentRamadan(date);
  const fasting = isFasting(r, date);
  const top = hero(refresh, date, fasting);
  const wide = desktop.matches && await import('./dashboard.js');
  const settle = (task) => Promise.race([task, new Promise((resolve) => setTimeout(resolve, 600))]);
  const [ayah, dua, week, , times] = await Promise.all([getAyah(ref).catch(() => getAyah('1:1')), wide && !fasting && wide.duaCard(date).catch(() => null), wide && settle(wide.weekCard(date)), settle(top.ready), state.place && settle(dayTimes(state.place, date).catch(() => null))]);
  const { minutes } = nowAt(state.place);
  const present = await nowCard(date, minutes, times, fasting).catch(() => null);
  const month = fasting && monthCard(r, date, minutes, times);
  const special = fasting && fastingDua(r, date, minutes, times);
  const khatm = fasting && khatmCard(r, date, refresh);
  const node = h('div', { class: 'home' },
    h('header', { class: 'page-head' }, h('h1', {}, `${weekday(date)}, ${formatDate(date)}`), h('p', { class: 'muted' }, formatHijri(toHijri(date)))),
    h('div', { class: 'home-main stack' }, top.box, present, month, !wide && [special, khatm], tiles(), week, wide && wide.surahsCard()),
    h('div', { class: 'home-side stack' }, wide && khatm, suggestions(date, fasting), wide && wide.toolCards(), wide && events(date)),
    h('div', { class: 'home-more stack' }, wide && special,
      h('section', { class: 'card daily' },
        h('h2', {}, tr('Бүгінгі аят', 'Аят дня')),
        h('p', { class: 'arabic', lang: 'ar', dir: 'rtl' }, ayah.ar),
        h('p', { class: 'translation' }, ayah.text),
        h('footer', { class: 'actions' }, link(`#/quran/${ayah.s}/${ayah.a}`, { class: 'ref' }, refTitle(ayah.s, ayah.a)), ayahActions(ayah))),
      dua));
  return { node, title: tr('Басты бет', 'Главная'), destroy: top.stop };
}
