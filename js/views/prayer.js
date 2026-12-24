import { now as exact } from '../clock.js';
import { dayCell, empty, h, icon, iconButton, link, segmented } from '../dom.js';
import { duration, formatDate, formatHijri, hijriDay, hijriSpan, monthTitle, prayerName, tr, untilPrayer, weekday, weekdayShort } from '../i18n.js';
import { downloadCalendar } from '../ics.js';
import { setSheet } from '../print.js';
import { dayTimes, nextPrayer, nowAt, TIMES, today } from '../prayer.js';
import { state } from '../store.js';
import { addDays, minutesOf, toHijri } from '../time.js';
import { choosePlace, placeButton } from './place.js';
import { dayName } from './shared.js';
import { clock, skyAt, sunScene } from './sun.js';

const CALLED = TIMES.filter((k) => k !== 'sunrise');
const dayOfWeek = (date) => new Date(date).getUTCDay();
const weekOf = (date) => Array.from({ length: 7 }, (_, i) => addDays(date, i - ((dayOfWeek(date) + 6) % 7)));

function monthDates(date) {
  const first = `${date.slice(0, 7)}-01`;
  return Array.from({ length: 31 }, (_, i) => addDays(first, i)).filter((d) => d.slice(0, 7) === date.slice(0, 7));
}

function shiftMonth(date, delta) {
  const dates = monthDates(date);
  const other = delta > 0 ? addDays(dates.at(-1), 1) : addDays(dates[0], -1);
  return `${other.slice(0, 7)}-01`;
}

const weekStrip = (date, now, select) =>
  h('div', { class: 'week-strip' },
    iconButton('back', tr('Алдыңғы апта', 'Предыдущая неделя'), () => select(addDays(date, -7))),
    weekOf(date).map((d) => h('button', {
      type: 'button', class: `day-chip${d === now ? ' is-today' : ''}`, 'aria-pressed': String(d === date),
      'aria-label': `${weekday(d)}, ${formatDate(d)}`, click: () => select(d),
    }, h('span', {}, weekdayShort(d)), h('strong', {}, +d.slice(8)))),
    iconButton('chevron', tr('Келесі апта', 'Следующая неделя'), () => select(addDays(date, 7))));

async function dayView(date, now, select) {
  const [times, next] = await Promise.all([dayTimes(state.place, date), nextPrayer(state.place)]);
  const minutes = nowAt(state.place).minutes;
  const isToday = date === now;
  const active = isToday && next.time === times[next.key] && !(next.key === 'fajr' && minutes > minutesOf(times.fajr)) ? next.key : null;
  const left = duration(Math.ceil(next.left / 60));
  const daylight = minutesOf(times.maghrib) - minutesOf(times.sunrise);
  return h('div', { class: 'stack' },
    weekStrip(date, now, select),
    h('section', { class: 'hero day-hero', 'data-sky': isToday ? skyAt(times, minutes) : 'day' },
      h('div', { class: 'day-now' },
        isToday
          ? [h('p', { class: 'hero-name' }, untilPrayer(next.key)), h('p', { class: 'hero-count', 'data-end': exact() + next.left * 1000 }, clock(next.left)), h('p', {}, tr(`Уақыты ${next.time}`, `Время ${next.time}`))]
          : [h('p', { class: 'hero-name' }, tr('Күн ұзақтығы', 'Световой день')), h('p', { class: 'hero-count' }, `${Math.floor(daylight / 60)}:${String(daylight % 60).padStart(2, '0')}`), h('p', {}, `${times.sunrise} – ${times.maghrib}`)]),
      h('div', { class: 'day-date' },
        h('strong', {}, weekday(date)), h('span', {}, formatDate(date)), h('span', {}, formatHijri(toHijri(date)))),
      sunScene(times, isToday ? minutes : -1)),
    times.approx && h('p', { class: 'notice' }, tr('Интернет жоқ: былтырғы осы күннің уақыты көрсетілді, 1–2 минут айырмашылық болуы мүмкін.', 'Нет интернета: показано время этого же дня прошлого года, возможна разница 1–2 минуты.')),
    h('ol', { class: 'timeline' }, TIMES.map((key) => {
      const passed = date < now || (isToday && minutesOf(times[key]) <= minutes);
      return h('li', { class: `${key === 'sunrise' ? 'minor ' : ''}${passed ? 'passed ' : ''}${active === key ? 'active' : ''}` },
        h('span', { class: 'timeline-name' }, prayerName(key), active === key && h('small', {}, tr(`${left} қалды`, `через ${left}`))),
        h('span', { class: 'time' }, times[key]));
    })),
    !isToday && h('button', { type: 'button', class: 'btn quiet', click: () => select(now) }, tr('Бүгінге оралу', 'Вернуться к сегодня')));
}

const paper = (dates, rows) => ({
  name: tr(`Намаз кестесі, ${monthTitle(dates[0])}, ${state.place.name}`, `Расписание намаза, ${monthTitle(dates[0])}, ${state.place.name}`),
  title: tr('Намаз кестесі', 'Расписание намаза'),
  place: state.place.name,
  period: monthTitle(dates[0]),
  hijri: hijriSpan(toHijri(dates[0]), toHijri(dates.at(-1))),
  head: [{ text: tr('Күні', 'Дата') }, { text: tr('Апта күні', 'День недели') }, { text: tr('Хижра', 'Хиджра') }, ...TIMES.map((k) => ({ text: k === 'sunrise' ? tr('Күн', 'Восход') : prayerName(k), main: k !== 'sunrise' }))],
  rows: dates.map((d, i) => ({ mark: dayOfWeek(d) === 5 && 'friday', cells: [+d.slice(8), weekday(d), hijriDay(toHijri(d)), ...TIMES.map((k) => rows[i][k])] })),
  notes: [state.place.kind === 'kz' ? tr('Дереккөз: ҚМДБ, muftyat.kz', 'Источник: ДУМК, muftyat.kz') : tr('Дереккөз: AlAdhan. Жергілікті мешіттің уақытымен салыстырыңыз', 'Источник: AlAdhan. Сверяйте с местной мечетью'),
    rows.some((t) => t.approx) && tr('. Уақыт шамамен, 1–2 минут айырмашылық болуы мүмкін.', '. Время приблизительное, возможна разница 1–2 минуты.')],
});

async function monthView(date, now, select) {
  const dates = monthDates(date);
  const rows = await Promise.all(dates.map((d) => dayTimes(state.place, d)));
  const exportMonth = () => downloadCalendar(`namaz-${date.slice(0, 7)}.ics`, state.place, dates.flatMap((d, i) =>
    CALLED.map((key) => ({ date: d, time: rows[i][key], title: tr(`${prayerName(key)} намазы`, `Намаз ${prayerName(key)}`), alarm: 0 }))));
  const wrap = h('div', { class: 'table-wrap times month' }, h('table', {},
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, tr('Күні', 'День')),
      TIMES.map((k) => h('th', { scope: 'col' }, k === 'sunrise' ? tr('Күн', 'Восх.') : prayerName(k))))),
    h('tbody', {}, dates.map((d, i) => h('tr', { class: `${d === now ? 'today ' : ''}${d < now ? 'past ' : ''}${dayOfWeek(d) === 5 ? 'friday ' : ''}${d === date && d !== now ? 'chosen' : ''}`, click: () => select(d) },
      h('th', { scope: 'row' }, dayCell(+d.slice(8), dayName(d), hijriDay(toHijri(d)))),
      TIMES.map((k) => h('td', { class: k === 'sunrise' ? 'faint' : 'strong' }, rows[i][k])))))));
  const node = h('div', { class: 'stack' },
    h('div', { class: 'day-nav' },
      iconButton('back', tr('Алдыңғы ай', 'Предыдущий месяц'), () => select(shiftMonth(date, -1))),
      h('strong', { class: 'center' }, monthTitle(date)),
      iconButton('chevron', tr('Келесі ай', 'Следующий месяц'), () => select(shiftMonth(date, 1)))),
    wrap,
    h('div', { class: 'buttons' },
      h('button', { type: 'button', class: 'btn', click: exportMonth }, icon('bell'), tr('Телефонға еске салғыш', 'Напоминания в телефон')),
      h('button', { type: 'button', class: 'btn quiet', click: () => print() }, icon('download'), tr('Басып шығару / PDF', 'Печать / PDF'))),
    h('p', { class: 'muted no-print' }, tr('Еске салғыш файлын ашсаңыз, сайт жабық тұрса да, телефон күнтізбесі намаз уақытын еске салады.', 'Откройте файл с напоминаниями, и календарь телефона сообщит о намазе, даже если сайт закрыт.')));
  return { node, sheet: paper(dates, rows) };
}

export default async function prayer({ refresh }) {
  const title = tr('Намаз уақыты', 'Время намаза');
  const head = h('header', { class: 'page-head split' }, h('h1', {}, title), state.place && placeButton(state.place, refresh));
  if (!state.place) {
    return { title, node: h('div', { class: 'stack' }, head, empty('pin', tr('Қаланы таңдаңыз', 'Выберите город'), tr('Намаз уақыты тұрған жеріңізге байланысты.', 'Время намаза зависит от вашего места.'),
      h('button', { type: 'button', class: 'btn', click: () => choosePlace(refresh) }, tr('Қаланы таңдау', 'Выбрать город')))) };
  }
  let now = today();
  let date = now;
  let ticket = 0;
  let drop = () => {};
  const day = h('div', {});
  const month = h('div', { class: 'pane-month' });
  const links = h('div', { class: 'pair no-print' },
    link('#/ramadan', { class: 'card continue' }, icon('moon'), h('strong', { class: 'grow' }, tr('Ораза кестесі', 'График оразы')), icon('chevron')),
    link('#/qibla', { class: 'card continue' }, icon('compass'), h('strong', { class: 'grow' }, tr('Құбыла бағыты', 'Направление киблы')), icon('chevron')),
    link('#/namaz', { class: 'card continue' }, icon('rug'), h('strong', { class: 'grow' }, tr('Намаз үйрену', 'Как совершать намаз')), icon('chevron')),
    link('#/screen', { class: 'card continue' }, icon('screen'), h('strong', { class: 'grow' }, tr('Мешіт экраны', 'Экран для мечети')), icon('chevron')));
  const panes = h('div', { class: 'schedule', 'data-mode': 'day' }, h('div', { class: 'pane-day stack' }, day, links), month);
  const tabs = h('div', { class: 'schedule-tabs' });
  const drawTabs = () => tabs.replaceChildren(segmented(tr('Көрініс', 'Вид'), [['day', tr('Күн', 'День')], ['month', tr('Ай', 'Месяц')]], panes.dataset.mode, (mode) => {
    panes.dataset.mode = mode;
    drawTabs();
    if (mode === 'month') month.querySelector('.today')?.scrollIntoView({ block: 'center' });
  }));
  const focusRow = (top) => {
    const wrap = month.querySelector('.table-wrap');
    const row = month.querySelector('.chosen, .today');
    if (wrap) wrap.scrollTop = top ?? (row ? row.offsetTop - wrap.clientHeight / 2 : 0);
  };
  const select = async (value) => {
    const mine = ++ticket;
    const top = value.slice(0, 7) === date.slice(0, 7) ? month.querySelector('.table-wrap')?.scrollTop : undefined;
    date = value;
    try {
      const [a, b] = await Promise.all([dayView(date, now, select), monthView(date, now, select)]);
      if (mine !== ticket) return;
      day.replaceChildren(a);
      month.replaceChildren(b.node);
      drop();
      drop = setSheet(b.sheet);
      focusRow(top);
    } catch {
      if (mine !== ticket) return;
      month.replaceChildren();
      drop();
      day.replaceChildren(empty('clock', tr('Уақыт жүктелмеді', 'Время не загрузилось'), tr('Интернетті тексеріп, қайталап көріңіз.', 'Проверьте интернет и попробуйте ещё раз.'),
        h('button', { type: 'button', class: 'btn', click: () => select(date) }, tr('Қайталау', 'Повторить'))));
    }
  };
  drawTabs();
  await select(now);
  const refreshDay = async () => {
    now = today();
    date = now;
    const mine = ticket;
    const fresh = await dayView(date, now, select).catch(() => null);
    if (fresh && mine === ticket) day.replaceChildren(fresh);
  };
  let minute = Math.floor(exact() / 60000);
  const timer = setInterval(() => {
    if (document.hidden || date !== now) return;
    const counter = day.querySelector('[data-end]');
    if (!counter) return;
    const left = Math.round((counter.dataset.end - exact()) / 1000);
    if (left > 0) counter.replaceChildren(...clock(left));
    if (left > 0 && Math.floor(exact() / 60000) === minute) return;
    minute = Math.floor(exact() / 60000);
    refreshDay();
  }, 1000);
  return {
    title,
    node: h('div', { class: 'stack' }, head, tabs, panes,
      h('p', { class: 'muted' }, state.place.kind === 'kz'
        ? tr('Дереккөз: Қазақстан мұсылмандары діни басқармасы (muftyat.kz).', 'Источник: Духовное управление мусульман Казахстана (muftyat.kz).')
        : tr('Дереккөз: AlAdhan, аймаққа сай есептеу әдісі. Жергілікті мешіттің уақытымен салыстырыңыз.', 'Источник: AlAdhan, метод расчёта выбран по региону. Сверяйте с местной мечетью.'))),
    mounted: () => focusRow(),
    destroy: () => {
      ticket = -1;
      drop();
      clearInterval(timer);
    },
  };
}
