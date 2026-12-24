import { empty, h, icon, iconButton, link, segmented } from '../dom.js';
import { duration, formatDate, formatHijri, monthTitle, prayerName, tr, weekday, weekdayShort } from '../i18n.js';
import { downloadCalendar } from '../ics.js';
import { dayTimes, nextPrayer, TIMES, today } from '../prayer.js';
import { PRAYERS, save, state } from '../store.js';
import { addDays, toHijri } from '../time.js';
import { choosePlace, placeButton } from './place.js';

const monthDates = (date) => {
  const first = `${date.slice(0, 7)}-01`;
  return Array.from({ length: 31 }, (_, i) => addDays(first, i)).filter((d) => d.slice(0, 7) === date.slice(0, 7));
};

function togglePrayed(date, key) {
  const done = state.prayed[date] || [];
  const prayed = { ...state.prayed, [date]: done.includes(key) ? done.filter((k) => k !== key) : [...done, key] };
  save({ prayed });
}

function week(now) {
  const dates = Array.from({ length: 7 }, (_, i) => addDays(now, i - 6));
  const total = dates.reduce((sum, d) => sum + (state.prayed[d]?.length || 0), 0);
  return h('section', { class: 'card' },
    h('h2', {}, tr('Соңғы 7 күн', 'Последние 7 дней')),
    h('p', { class: 'muted' }, tr(`35 намаздың ${total}-і белгіленді`, `Отмечено ${total} из 35 намазов`)),
    h('div', { class: 'week' }, dates.map((d) => {
      const n = state.prayed[d]?.length || 0;
      return h('div', { class: 'week-day' },
        h('div', { class: 'week-bar', role: 'img', 'aria-label': `${formatDate(d)}: ${n}/5` }, h('span', { style: { height: `${n * 20}%` } })),
        h('span', { class: 'muted' }, weekdayShort(d)));
    })));
}

async function dayView(date, now, redraw) {
  const [times, next] = await Promise.all([dayTimes(state.place, date), nextPrayer(state.place)]);
  const isToday = date === now;
  const done = state.prayed[date] || [];
  return h('div', { class: 'stack' },
    h('div', { class: 'day-nav' },
      iconButton('back', tr('Алдыңғы күн', 'Предыдущий день'), () => redraw(addDays(date, -1))),
      h('div', { class: 'center' }, h('strong', {}, `${weekday(date)}, ${formatDate(date)}`), h('span', { class: 'muted' }, formatHijri(toHijri(date)))),
      iconButton('chevron', tr('Келесі күн', 'Следующий день'), () => redraw(addDays(date, 1)))),
    times.approx && h('p', { class: 'notice' }, tr('Интернет жоқ: былтырғы осы күннің уақыты көрсетілді, 1–2 минут айырма болуы мүмкін.', 'Нет интернета: показано время этого же дня прошлого года, возможна разница 1–2 минуты.')),
    h('div', { class: 'list times' }, TIMES.map((key) => {
      const active = isToday && next.key === key && next.time === times[key];
      const body = [
        h('span', { class: 'row-text' }, h('strong', {}, prayerName(key)), active && h('span', { class: 'muted' }, tr(`${duration(Math.ceil(next.left / 60))} қалды`, `через ${duration(Math.ceil(next.left / 60))}`))),
        h('span', { class: 'time' }, times[key]),
      ];
      if (!PRAYERS.includes(key)) return h('div', { class: 'row soft' }, body, h('span', { class: 'check-space' }));
      return h('label', { class: `row${active ? ' active' : ''}` }, body,
        h('input', { type: 'checkbox', class: 'check', checked: done.includes(key), disabled: date > now, 'aria-label': tr(`${prayerName(key)} намазы оқылды`, `Намаз ${prayerName(key)} совершён`), change: () => togglePrayed(date, key) }));
    })),
    !isToday && h('button', { type: 'button', class: 'btn quiet', click: () => redraw(now) }, tr('Бүгінге оралу', 'Вернуться к сегодня')));
}

async function monthView(date, now, redraw) {
  const dates = monthDates(date);
  const rows = await Promise.all(dates.map((d) => dayTimes(state.place, d)));
  const exportMonth = () => downloadCalendar(`namaz-${date.slice(0, 7)}.ics`, state.place, dates.flatMap((d, i) =>
    PRAYERS.map((key) => ({ date: d, time: rows[i][key], title: tr(`${prayerName(key)} намазы`, `Намаз ${prayerName(key)}`), alarm: 0 }))));
  const last = dates.at(-1);
  return h('div', { class: 'stack' },
    h('div', { class: 'day-nav' },
      iconButton('back', tr('Алдыңғы ай', 'Предыдущий месяц'), () => redraw(addDays(dates[0], -1))),
      h('strong', { class: 'center' }, monthTitle(date)),
      iconButton('chevron', tr('Келесі ай', 'Следующий месяц'), () => redraw(addDays(last, 1)))),
    h('div', { class: 'table-wrap' }, h('table', {},
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, tr('Күн', 'День')), TIMES.map((k) => h('th', { scope: 'col' }, k === 'sunrise' ? tr('Күн', 'Восх.') : prayerName(k))))),
      h('tbody', {}, dates.map((d, i) => h('tr', { class: d === now && 'today' },
        h('th', { scope: 'row' }, `${+d.slice(8)} ${weekdayShort(d)}`), TIMES.map((k) => h('td', {}, rows[i][k]))))))),
    h('button', { type: 'button', class: 'btn', click: exportMonth }, icon('bell'), tr('Телефон күнтізбесіне ескертумен қосу', 'Добавить в календарь телефона с напоминаниями')),
    h('p', { class: 'muted' }, tr('Файлды ашсаңыз, телефон күнтізбесі намаз уақытында ескертеді, тіпті сайт жабық болса да.', 'Откройте файл, и календарь телефона напомнит о намазе, даже если сайт закрыт.')));
}

export default async function prayer({ refresh }) {
  const title = tr('Намаз уақыты', 'Время намаза');
  const head = h('header', { class: 'page-head split' }, h('h1', {}, title), state.place && placeButton(state.place, refresh));
  if (!state.place) {
    return { title, node: h('div', { class: 'stack' }, head, empty('pin', tr('Қаланы таңдаңыз', 'Выберите город'), tr('Намаз уақыты орныңызға байланысты.', 'Время намаза зависит от вашего места.'),
      h('button', { type: 'button', class: 'btn', click: () => choosePlace(refresh) }, tr('Қаланы таңдау', 'Выбрать город')))) };
  }
  const now = today();
  let mode = 'day';
  let ticket = 0;
  const body = h('div', {});
  const tabs = h('div', {});
  const redraw = async (date) => {
    const mine = ++ticket;
    tabs.replaceChildren(segmented(tr('Көрініс', 'Вид'), [['day', tr('Күн', 'День')], ['month', tr('Ай', 'Месяц')]], mode, (value) => {
      mode = value;
      redraw(date);
    }));
    let view;
    try {
      view = await (mode === 'day' ? dayView : monthView)(date, now, redraw);
    } catch {
      view = empty('clock', tr('Уақыт жүктелмеді', 'Время не загрузилось'), tr('Интернетті тексеріп, қайталап көріңіз.', 'Проверьте интернет и попробуйте ещё раз.'),
        h('button', { type: 'button', class: 'btn', click: () => redraw(date) }, tr('Қайталау', 'Повторить')));
    }
    if (mine === ticket) body.replaceChildren(view);
  };
  await redraw(now);
  const timer = setInterval(() => mode === 'day' && !document.hidden && today() === now && body.querySelector('.active') && redraw(now), 60000);
  const kz = state.place.kind === 'kz';
  return {
    title,
    node: h('div', { class: 'stack' }, head, tabs, body,
      h('div', { class: 'pair' },
        link('#/ramadan', { class: 'card continue' }, icon('moon'), h('strong', { class: 'grow' }, tr('Ораза кестесі', 'График оразы')), icon('chevron')),
        link('#/qibla', { class: 'card continue' }, icon('compass'), h('strong', { class: 'grow' }, tr('Құбыла бағыты', 'Направление киблы')), icon('chevron'))),
      week(now),
      h('p', { class: 'muted' }, kz
        ? tr('Дереккөз: Қазақстан мұсылмандары діни басқармасы (muftyat.kz).', 'Источник: Духовное управление мусульман Казахстана (muftyat.kz).')
        : tr('Дереккөз: AlAdhan, аймаққа сай есептеу әдісі. Жергілікті мешіттің уақытымен салыстырыңыз.', 'Источник: AlAdhan, метод расчёта выбран по региону. Сверяйте с местной мечетью.'))),
    destroy: () => {
      ticket = -1;
      clearInterval(timer);
    },
  };
}
