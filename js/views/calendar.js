import { h, icon, iconButton } from '../dom.js';
import { days, formatDate, formatHijri, hijriSpan, monthTitle, nightOf, tr, weekday, weekdayShort } from '../i18n.js';
import { today } from '../prayer.js';
import { addDays, diffDays, eventOn, toHijri, upcomingEvents } from '../time.js';

const monthOf = (date) => date.slice(0, 7);
const mondayOf = (date) => addDays(date, -((new Date(date).getUTCDay() + 6) % 7));

function monthDates(date) {
  const first = `${monthOf(date)}-01`;
  return Array.from({ length: 31 }, (_, i) => addDays(first, i)).filter((d) => monthOf(d) === monthOf(date));
}

export default async function calendar() {
  const now = today();
  const title = tr('Ислам күнтізбесі', 'Исламский календарь');
  const events = upcomingEvents(now, 18);
  const panel = h('section', { class: 'hero panel month-panel', 'data-sky': 'day' });
  const list = h('div', { class: 'list picks' });
  let chosen = now;

  const shift = (step) => {
    const dates = monthDates(chosen);
    select(step > 0 ? addDays(dates.at(-1), 1) : `${monthOf(addDays(dates[0], -1))}-01`);
  };

  function select(date, jump = false) {
    chosen = date;
    const dates = monthDates(date);
    const start = mondayOf(dates[0]);
    const name = eventOn(date);
    const cells = Array.from({ length: diffDays(start, dates.at(-1)) + 1 }, (_, i) => addDays(start, i));
    panel.replaceChildren(
      h('div', { class: 'panel-nav' },
        iconButton('back', tr('Алдыңғы ай', 'Предыдущий месяц'), () => shift(-1)),
        h('div', {}, h('strong', { class: 'hero-name' }, monthTitle(date)), h('span', {}, hijriSpan(toHijri(dates[0]), toHijri(dates.at(-1))))),
        iconButton('chevron', tr('Келесі ай', 'Следующий месяц'), () => shift(1))),
      h('div', { class: 'month-grid' },
        Array.from({ length: 7 }, (_, i) => h('span', { class: 'month-day', 'aria-hidden': 'true' }, weekdayShort(addDays(start, i)))),
        cells.map((d) => {
          if (d < dates[0]) return h('span', {});
          const event = eventOn(d);
          return h('button', {
            type: 'button', class: `month-cell${d === now ? ' is-today' : ''}${event ? ' has-event' : ''}`, 'aria-pressed': String(d === date),
            'aria-label': [formatDate(d), formatHijri(toHijri(d)), event && tr(...event)].filter(Boolean).join(', '), click: () => select(d),
          }, h('strong', {}, +d.slice(8)), h('small', {}, toHijri(d).d));
        })),
      h('div', { class: 'day-info', role: 'status' },
        h('span', { class: 'row-text' }, h('strong', { class: 'hero-name' }, name ? tr(...name) : formatHijri(toHijri(date))),
          h('span', {}, name ? `${formatHijri(toHijri(date))}, ${formatDate(date)}` : `${formatDate(date, true)}, ${weekday(date)}`)),
        date === now ? h('span', { class: 'pill' }, tr('Бүгін', 'Сегодня')) : h('button', { type: 'button', class: 'pill', click: () => select(now) }, icon('reset'), tr('Бүгінге', 'К сегодня'))));
    [...list.children].forEach((row, i) => row.setAttribute('aria-pressed', String(events[i].date === date)));
    if (jump && panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ block: 'start' });
  }

  list.append(...events.map((e) => {
    const left = diffDays(now, e.date);
    return h('button', { type: 'button', class: 'row', click: () => select(e.date, true) },
      h('span', { class: 'row-text' },
        h('strong', {}, tr(...e.name)),
        h('span', { class: 'muted' }, e.night ? nightOf(addDays(e.date, -1), e.date) : `${formatDate(e.date, true)}, ${weekday(e.date)}`),
        h('span', { class: 'muted' }, formatHijri(e.hijri), !e.official && tr(' (болжамды)', ' (предварительно)'))),
      h('span', { class: 'time small' }, left === 0 ? tr('Бүгін', 'Сегодня') : days(left)));
  }));
  select(now);
  return {
    title,
    node: h('div', { class: 'stack' },
      h('header', { class: 'page-head' }, h('h1', {}, title), h('p', { class: 'muted' }, tr(`Бүгін ${formatHijri(toHijri(now))}`, `Сегодня ${formatHijri(toHijri(now))}`))),
      h('div', { class: 'two' }, panel, h('div', { class: 'stack side' }, list,
        h('p', { class: 'notice' }, tr('2027 жылғы күндер – ҚМДБ бекіткен кесте бойынша. «Болжамды» деп белгіленгендері Умм әл-Құра күнтізбесі бойынша есептелген, бір күнге ауысуы мүмкін.', 'Даты 2027 года – по таблице ДУМК. Отмеченные «предварительно» вычислены по календарю Умм аль-Кура и могут сдвинуться на день.'))))),
  };
}
