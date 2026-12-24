import { empty, h, icon, iconButton } from '../dom.js';
import { days, duration, formatDate, tr, weekday, weekdayShort } from '../i18n.js';
import { downloadCalendar } from '../ics.js';
import { dayTimes, nowAt, today } from '../prayer.js';
import { state } from '../store.js';
import { addDays, currentRamadan, diffDays, minutesOf, ramadan } from '../time.js';
import { choosePlace, placeButton } from './place.js';

const QADR_EVE = 25;
const fastLength = (t) => minutesOf(t.maghrib) - minutesOf(t.fajr);

export function fastingStep(r, date, minutes, times, tomorrow) {
  if (minutes < minutesOf(times.fajr)) return { label: tr('Ауыз бекітуге дейін', 'До конца сухура'), time: times.fajr, left: minutesOf(times.fajr) - minutes, sky: 'night' };
  if (minutes < minutesOf(times.maghrib)) return { label: tr('Ауызашарға дейін', 'До ифтара'), time: times.maghrib, left: minutesOf(times.maghrib) - minutes, sky: 'dusk' };
  if (addDays(date, 1) >= r.eid) return null;
  return { label: tr('Келесі ауыз бекітуге дейін', 'До следующего сухура'), time: tomorrow.fajr, left: 1440 - minutes + minutesOf(tomorrow.fajr), sky: 'night' };
}

function summary(r, now, dates, times) {
  const inside = now >= r.start && now < r.eid;
  const facts = h('dl', { class: 'facts' },
    [[tr('Басталуы', 'Начало'), formatDate(r.start)], [tr('Қадір түні', 'Ночь Кадыр'), tr(`${formatDate(dates[QADR_EVE])} кешінде`, `вечером ${formatDate(dates[QADR_EVE])}`)], [tr('Ораза айт', 'Ораза айт'), formatDate(r.eid)]]
      .map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));
  if (inside) {
    const day = diffDays(r.start, now);
    const step = fastingStep(r, now, nowAt(state.place).minutes, times[day], times[day + 1]);
    return h('section', { class: 'hero', 'data-sky': step?.sky || 'night' },
      h('p', {}, tr(`Рамазанның ${day + 1}-күні`, `${day + 1}-й день Рамадана`)),
      step
        ? [h('p', { class: 'hero-name' }, step.label), h('p', { class: 'hero-time' }, step.time), h('p', { class: 'hero-left' }, tr(`${duration(step.left)} қалды`, `осталось ${duration(step.left)}`))]
        : h('p', { class: 'hero-name' }, tr('Соңғы ораза аяқталды. Ораза айт құтты болсын!', 'Последний пост завершён. С праздником Ораза айт!')), facts);
  }
  const left = diffDays(now, r.start);
  return h('section', { class: 'hero', 'data-sky': 'night' },
    h('p', { class: 'hero-name' }, left > 0 ? tr('Рамазанға дейін', 'До Рамадана') : tr('Рамазан өтті', 'Рамадан прошёл')),
    h('p', { class: 'hero-time medium' }, left > 0 ? days(left) : r.start.slice(0, 4)),
    h('p', { class: 'hero-left' }, tr(`Ораза ұзақтығы: ${duration(fastLength(times[0]))} – ${duration(fastLength(times.at(-1)))}`, `Длина поста: от ${duration(fastLength(times[0]))} до ${duration(fastLength(times.at(-1)))}`)), facts);
}

function yearsCard(year, now, redraw) {
  const first = currentRamadan(now).year;
  return h('section', { class: 'card stack no-print' }, h('h2', {}, tr('Келесі жылдар', 'Следующие годы')),
    h('div', { class: 'years' }, Array.from({ length: 6 }, (_, i) => ramadan(first + i)).map((r) =>
      h('button', { type: 'button', 'aria-pressed': String(r.year === year), click: () => redraw(r.year) },
        h('strong', {}, r.start.slice(0, 4)), h('span', { class: 'grow' }, `${formatDate(r.start)} – ${formatDate(addDays(r.eid, -1))}`),
        h('span', { class: 'muted' }, r.official ? tr('ҚМДБ', 'ДУМК') : tr('болжамды', 'предварительно'))))));
}

async function schedule(year, now, redraw) {
  const r = ramadan(year);
  const dates = Array.from({ length: r.length }, (_, i) => addDays(r.start, i));
  const times = await Promise.all(dates.map((d) => dayTimes(state.place, d)));
  const from = Math.min(...times.map((t) => minutesOf(t.fajr)));
  const to = Math.max(...times.map((t) => minutesOf(t.maghrib)));
  const percent = (time) => ((minutesOf(time) - from) / (to - from)) * 100;
  const exportAll = () => downloadCalendar(`oraza-${year}.ics`, state.place, dates.flatMap((date, i) => [
    { date, time: times[i].fajr, title: tr('Ауыз бекіту уақыты', 'Окончание сухура'), alarm: 30 },
    { date, time: times[i].maghrib, title: tr('Ауызашар', 'Ифтар'), alarm: 10 },
  ]));
  return h('div', { class: 'stack ramadan-page' },
    h('div', { class: 'day-nav' },
      iconButton('back', tr('Алдыңғы жыл', 'Предыдущий год'), () => redraw(year - 1)),
      h('div', { class: 'center' }, h('strong', {}, tr(`Рамазан ${r.start.slice(0, 4)}`, `Рамадан ${r.start.slice(0, 4)}`)),
        h('span', { class: 'muted' }, `${formatDate(r.start)} – ${formatDate(addDays(r.eid, -1))}, ${days(r.length)}`)),
      iconButton('chevron', tr('Келесі жыл', 'Следующий год'), () => redraw(year + 1))),
    summary(r, now, dates, times),
    h('div', { class: 'buttons no-print' },
      h('button', { type: 'button', class: 'btn', click: exportAll }, icon('bell'), tr('Телефонға еске салғыш', 'Напоминания в телефон')),
      h('button', { type: 'button', class: 'btn quiet', click: () => print() }, icon('download'), tr('Басып шығару / PDF', 'Печать / PDF'))),
    h('p', { class: 'notice' }, r.official
      ? tr('Күндерді ҚМДБ бекіткен. Жаңа айдың көрінуіне қарай бір күнге ауысуы мүмкін.', 'Даты утверждены ДУМК. Возможен сдвиг на день по новолунию.')
      : tr('Күндер болжамды, астрономиялық есеп бойынша алынған. Нақты күнін ҚМДБ жариялайды.', 'Даты предварительные, по астрономическому расчёту. Точные объявляет ДУМК.')),
    times.some((t) => t.approx) && h('p', { class: 'notice' }, tr('Интернет жоқ: уақыт сақталған жыл бойынша көрсетілді, 1–2 минут айырмашылық болуы мүмкін.', 'Нет интернета: время по сохранённому году, возможна разница 1–2 минуты.')),
    h('div', { class: 'table-wrap fasting-table' }, h('table', {},
      h('thead', {}, h('tr', {},
        h('th', { scope: 'col' }, tr('Күні', 'Дата')), h('th', { scope: 'col' }, tr('Ауыз бекіту', 'Сухур до')),
        h('th', { scope: 'col', class: 'span' }, tr('Ұзақтығы', 'Длина поста')), h('th', { scope: 'col' }, tr('Ауызашар', 'Ифтар')))),
      h('tbody', {}, dates.map((date, i) => {
        const t = times[i];
        return h('tr', { class: `${date === now ? 'today ' : ''}${date < now ? 'past' : ''}`, 'aria-current': date === now && 'date' },
          h('th', { scope: 'row' }, h('span', { class: 'fast-day' }, h('span', { class: 'fast-number' }, i + 1),
            h('span', {}, h('strong', {}, formatDate(date)), h('small', { title: weekday(date) }, i === QADR_EVE ? tr(`${weekdayShort(date)}, Қадір түні`, `${weekdayShort(date)}, ночь Кадыр`) : weekdayShort(date))))),
          h('td', { class: 'strong' }, t.fajr),
          h('td', { class: 'span' }, h('span', { class: 'fast-bar', 'aria-hidden': 'true' }, h('span', { style: { 'margin-inline-start': `${percent(t.fajr)}%`, width: `${percent(t.maghrib) - percent(t.fajr)}%` } })), h('small', {}, duration(fastLength(t)))),
          h('td', { class: 'strong' }, t.maghrib));
      })))),
    yearsCard(year, now, redraw));
}

export default async function view({ refresh }) {
  const title = tr('Ораза кестесі', 'График оразы');
  const head = h('header', { class: 'page-head split' }, h('h1', {}, title), state.place && placeButton(state.place, refresh));
  if (!state.place) {
    return { title, node: h('div', { class: 'stack' }, head, empty('moon', tr('Қаланы таңдаңыз', 'Выберите город'), tr('Ауыз бекіту мен ауызашар уақыты тұрған жеріңізге байланысты.', 'Время сухура и ифтара зависит от вашего места.'),
      h('button', { type: 'button', class: 'btn', click: () => choosePlace(refresh) }, tr('Қаланы таңдау', 'Выбрать город')))) };
  }
  const now = today();
  const body = h('div', {});
  let ticket = 0;
  const redraw = async (year) => {
    const mine = ++ticket;
    let content;
    try {
      content = await schedule(year, now, redraw);
    } catch {
      content = empty('clock', tr('Кесте жүктелмеді', 'График не загрузился'), tr('Интернетті тексеріп, қайталап көріңіз.', 'Проверьте интернет и попробуйте ещё раз.'),
        h('button', { type: 'button', class: 'btn', click: () => redraw(year) }, tr('Қайталау', 'Повторить')));
    }
    if (mine === ticket) body.replaceChildren(content);
  };
  await redraw(currentRamadan(now).year);
  return { title, node: h('div', { class: 'stack' }, head, body) };
}
