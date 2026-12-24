import { empty, h, icon, iconButton } from '../dom.js';
import { days, duration, formatDate, tr, weekdayShort } from '../i18n.js';
import { downloadCalendar } from '../ics.js';
import { dayTimes, nowAt, today } from '../prayer.js';
import { save, state } from '../store.js';
import { addDays, currentRamadan, diffDays, minutesOf, ramadan } from '../time.js';
import { choosePlace, placeButton } from './place.js';

function countdown(r, now, times) {
  const minutes = nowAt(state.place).minutes;
  const row = times[diffDays(r.start, now)];
  const steps = [
    [tr('Ауыз бекітуге', 'До конца сухура'), minutesOf(row.fajr), row.fajr],
    [tr('Ауызашарға', 'До ифтара'), minutesOf(row.maghrib), row.maghrib],
  ];
  const step = steps.find((s) => s[1] > minutes);
  return h('section', { class: 'hero', 'data-sky': step === steps[1] ? 'dusk' : 'night' },
    h('p', {}, tr(`Рамазанның ${diffDays(r.start, now) + 1}-күні`, `${diffDays(r.start, now) + 1}-й день Рамадана`)),
    step
      ? [h('p', { class: 'hero-name' }, step[0]), h('p', { class: 'hero-time' }, step[2]), h('p', { class: 'hero-left' }, tr(`${duration(step[1] - minutes)} қалды`, `осталось ${duration(step[1] - minutes)}`))]
      : h('p', { class: 'hero-name' }, tr('Бүгінгі ораза аяқталды', 'Сегодняшний пост завершён')));
}

async function schedule(year, now, redraw) {
  const r = ramadan(year);
  const dates = Array.from({ length: r.length }, (_, i) => addDays(r.start, i));
  const times = await Promise.all(dates.map((d) => dayTimes(state.place, d)));
  const inside = now >= r.start && now < r.eid;
  const counter = h('strong', {});
  const drawCounter = () => {
    const n = dates.filter((d) => state.fasted.includes(d)).length;
    counter.textContent = tr(`Ұсталған ораза: ${n} / ${r.length}`, `Дней поста: ${n} / ${r.length}`);
  };
  drawCounter();
  const mark = (date) => {
    save({ fasted: state.fasted.includes(date) ? state.fasted.filter((d) => d !== date) : [...state.fasted, date] });
    drawCounter();
  };
  const exportAll = () => downloadCalendar(`oraza-${year}.ics`, state.place, dates.flatMap((date, i) => [
    { date, time: times[i].fajr, title: tr('Ауыз бекіту уақыты', 'Окончание сухура'), alarm: 30 },
    { date, time: times[i].maghrib, title: tr('Ауызашар', 'Ифтар'), alarm: 10 },
  ]));
  return h('div', { class: 'stack' },
    inside && countdown(r, now, times),
    h('div', { class: 'day-nav' },
      iconButton('back', tr('Алдыңғы жыл', 'Предыдущий год'), () => redraw(year - 1)),
      h('div', { class: 'center' }, h('strong', {}, tr(`Рамазан ${r.start.slice(0, 4)} (${year} һ.)`, `Рамадан ${r.start.slice(0, 4)} (${year} г. х.)`)),
        h('span', { class: 'muted' }, `${formatDate(r.start)} – ${formatDate(addDays(r.eid, -1))}, ${days(r.length)}`)),
      iconButton('chevron', tr('Келесі жыл', 'Следующий год'), () => redraw(year + 1))),
    h('p', { class: 'notice' }, r.official
      ? tr(`ҚМДБ бекіткен күндер. Ораза айт: ${formatDate(r.eid)}. Айдың көрінуіне қарай бір күнге жылжуы мүмкін.`, `Даты утверждены ДУМК. Ораза айт: ${formatDate(r.eid)}. Возможен сдвиг на день по новолунию.`)
      : tr(`Күндер болжам (астрономиялық есеп бойынша). Ораза айт: ${formatDate(r.eid)}. Нақты күнді ҚМДБ жариялайды.`, `Даты предварительные, по астрономическому расчёту. Ораза айт: ${formatDate(r.eid)}. Точную дату объявляет ДУМК.`)),
    times.some((t) => t.approx) && h('p', { class: 'notice' }, tr('Интернет жоқ: уақыт сақталған жыл бойынша, 1–2 минут айырма болуы мүмкін.', 'Нет интернета: время по сохранённому году, возможна разница 1–2 минуты.')),
    h('div', { class: 'table-wrap' }, h('table', { class: 'fasting' },
      h('thead', {}, h('tr', {}, [tr('№', '№'), tr('Күні', 'Дата'), tr('Ауыз бекіту', 'Сухур до'), tr('Ауызашар', 'Ифтар'), tr('Ораза', 'Пост')].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, dates.map((date, i) => h('tr', { class: date === now && 'today' },
        h('td', {}, i + 1),
        h('th', { scope: 'row' }, `${formatDate(date)}, ${weekdayShort(date)}`, i === 25 && h('span', { class: 'tag' }, tr('Кешке – Қадір түні', 'Вечером – ночь Кадыр'))),
        h('td', { class: 'strong' }, times[i].fajr),
        h('td', { class: 'strong' }, times[i].maghrib),
        h('td', {}, h('input', { type: 'checkbox', class: 'check', checked: state.fasted.includes(date), disabled: date > now, 'aria-label': tr(`${formatDate(date)}: ораза ұсталды`, `${formatDate(date)}: пост соблюдён`), change: () => mark(date) }))))))),
    counter,
    h('div', { class: 'buttons' },
      h('button', { type: 'button', class: 'btn', click: exportAll }, icon('bell'), tr('Күнтізбеге ескертумен қосу', 'В календарь с напоминаниями')),
      h('button', { type: 'button', class: 'btn quiet', click: () => print() }, icon('download'), tr('Басып шығару / PDF', 'Печать / PDF'))));
}

export default async function view({ refresh }) {
  const title = tr('Ораза кестесі', 'График оразы');
  const head = h('header', { class: 'page-head split' }, h('h1', {}, title), state.place && placeButton(state.place, refresh));
  if (!state.place) {
    return { title, node: h('div', { class: 'stack' }, head, empty('moon', tr('Қаланы таңдаңыз', 'Выберите город'), tr('Ауыз бекіту мен ауызашар уақыты орныңызға байланысты.', 'Время сухура и ифтара зависит от вашего места.'),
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
