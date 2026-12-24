import { h, icon, link, svg } from '../dom.js';
import { getAyah, refTitle, surahName } from '../data.js';
import { days, duration, formatDate, formatHijri, prayerName, tr, weekday } from '../i18n.js';
import { nextPrayer, today } from '../prayer.js';
import { state } from '../store.js';
import { currentRamadan, diffDays, minutesOf, toHijri } from '../time.js';
import { ayahActions } from './shared.js';
import { choosePlace } from './place.js';

const DAILY = ['2:153', '2:186', '2:255', '3:139', '13:28', '14:7', '16:90', '16:97', '16:128', '33:41', '39:53', '40:60', '42:30', '49:10', '49:12', '49:13', '50:16', '55:60', '93:5', '94:5', '94:6', '29:45', '20:114', '23:118', '3:8', '2:201', '17:24'];

const SKY = { fajr: 'night', sunrise: 'dawn', dhuhr: 'day', asr: 'day', maghrib: 'dusk', isha: 'night' };

const point = (progress) => {
  const angle = Math.PI * (1 - progress);
  return [160 + 140 * Math.cos(angle), 92 - 78 * Math.sin(angle)];
};

function sunArc(times, minutes) {
  const rise = minutesOf(times.sunrise);
  const set = minutesOf(times.maghrib);
  const progress = (minutes - rise) / (set - rise);
  const marks = ['sunrise', 'dhuhr', 'asr', 'maghrib'].map((key) => {
    const [cx, cy] = point((minutesOf(times[key]) - rise) / (set - rise));
    return svg('circle', { class: 'arc-mark', cx, cy, r: 3.5 });
  });
  const [cx, cy] = point(Math.min(1, Math.max(0, progress)));
  return svg('svg', { class: 'arc', viewBox: '0 0 320 100', 'aria-hidden': 'true' },
    svg('path', { class: 'arc-line', d: 'M20 92 A140 78 0 0 1 300 92' }),
    svg('path', { class: 'arc-ground', d: 'M0 92 H320' }),
    marks,
    progress >= 0 && progress <= 1 && svg('circle', { class: 'arc-sun', cx, cy, r: 9 }));
}

function hero(refresh) {
  const box = h('section', { class: 'hero', 'data-sky': 'night' });
  if (!state.place) {
    box.append(
      h('h2', { class: 'hero-title' }, tr('Намаз уақытын көру үшін қалаңызды таңдаңыз', 'Выберите город, чтобы видеть время намаза')),
      h('p', {}, tr('Қазақстанның барлық елді мекендері және әлем қалалары бар.', 'Есть все населённые пункты Казахстана и города мира.')),
      h('button', { type: 'button', class: 'btn light', click: () => choosePlace(refresh) }, icon('pin'), tr('Қаланы таңдау', 'Выбрать город')));
    return { box, stop() {} };
  }
  let timer;
  let alive = true;
  const update = async () => {
    try {
      const next = await nextPrayer(state.place);
      if (!alive) return;
      const past = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].findLast((k) => minutesOf(next.times[k]) <= next.now.minutes);
      box.dataset.sky = SKY[past] || 'night';
      box.replaceChildren(
        h('button', { type: 'button', class: 'hero-place', click: () => choosePlace(refresh) }, icon('pin'), state.place.name),
        link('#/prayer', { class: 'hero-main' },
          h('span', { class: 'hero-name' }, prayerName(next.key)),
          h('span', { class: 'hero-time' }, next.time),
          h('span', { class: 'hero-left' }, tr(`${duration(Math.ceil(next.left / 60))} қалды`, `через ${duration(Math.ceil(next.left / 60))}`))),
        sunArc(next.times, next.now.minutes));
      timer = setTimeout(update, 60000 - (Date.now() % 60000) + 200);
    } catch {
      if (!alive) return;
      box.replaceChildren(
        h('button', { type: 'button', class: 'hero-place', click: () => choosePlace(refresh) }, icon('pin'), state.place.name),
        h('p', {}, tr('Намаз уақыты жүктелмеді. Интернетті тексеріңіз.', 'Время намаза не загрузилось. Проверьте интернет.')),
        h('button', { type: 'button', class: 'btn light', click: update }, tr('Қайталау', 'Повторить')));
    }
  };
  update();
  return {
    box,
    stop() {
      alive = false;
      clearTimeout(timer);
    },
  };
}

function reading() {
  const last = state.last || { s: 1, a: 1 };
  return link(`#/quran/${last.s}/${last.a}`, { class: 'card continue' },
    icon('book'),
    h('span', { class: 'grow' },
      h('span', { class: 'muted' }, state.last ? tr('Оқуды жалғастыру', 'Продолжить чтение') : tr('Оқуды бастау', 'Начать чтение')),
      h('strong', {}, `${surahName(last.s)}, ${tr(`${last.a}-аят`, `аят ${last.a}`)}`)),
    icon('chevron'));
}

function fasting(date) {
  const r = currentRamadan(date);
  const inside = date >= r.start;
  const left = diffDays(date, r.start);
  return link('#/ramadan', { class: 'card continue' },
    icon('moon'),
    h('span', { class: 'grow' },
      h('span', { class: 'muted' }, tr('Ораза кестесі', 'График оразы')),
      h('strong', {}, inside
        ? tr(`Рамазанның ${diffDays(r.start, date) + 1}-күні`, `${diffDays(r.start, date) + 1}-й день Рамадана`)
        : tr(`Рамазанға ${days(left)} қалды`, `До Рамадана ${days(left)}`))),
    icon('chevron'));
}

const TILES = [
  ['duas', 'hands', 'Дұғалар', 'Дуа'],
  ['qibla', 'compass', 'Құбыла', 'Кибла'],
  ['calendar', 'calendar', 'Күнтізбе', 'Календарь'],
  ['hifz', 'layers', 'Жаттау', 'Заучивание'],
  ['khatm', 'target', 'Хатым', 'Хатм'],
  ['saved', 'bookmark', 'Сақталған', 'Закладки'],
];

export const tiles = () =>
  h('nav', { class: 'tiles', 'aria-label': tr('Бөлімдер', 'Разделы') },
    TILES.map(([path, name, kk, ru]) => link(`#/${path}`, { class: 'tile' }, icon(name), h('span', {}, tr(kk, ru)))));

export default async function home({ refresh }) {
  const date = today();
  const ref = DAILY[Math.abs(diffDays('2026-01-01', date)) % DAILY.length];
  const ayah = await getAyah(ref);
  const top = hero(refresh);
  const node = h('div', { class: 'stack' },
    h('header', { class: 'page-head' },
      h('h1', {}, `${weekday(date)}, ${formatDate(date)}`),
      h('p', { class: 'muted' }, formatHijri(toHijri(date)))),
    top.box,
    h('div', { class: 'pair' }, reading(), fasting(date)),
    tiles(),
    h('section', { class: 'card daily' },
      h('h2', {}, tr('Күн аяты', 'Аят дня')),
      h('p', { class: 'arabic', lang: 'ar', dir: 'rtl' }, ayah.ar),
      h('p', { class: 'translation' }, ayah.text),
      h('footer', { class: 'actions' }, link(`#/quran/${ayah.s}/${ayah.a}`, { class: 'ref' }, refTitle(ayah.s, ayah.a)), ayahActions(ayah))));
  return { node, title: tr('Басты бет', 'Главная'), destroy: top.stop };
}
