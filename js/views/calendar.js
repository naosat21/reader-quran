import { h } from '../dom.js';
import { days, formatDate, formatHijri, nightOf, tr, weekday } from '../i18n.js';
import { today } from '../prayer.js';
import { addDays, diffDays, toHijri, upcomingEvents } from '../time.js';

export default async function calendar() {
  const now = today();
  const title = tr('Ислам күнтізбесі', 'Исламский календарь');
  const events = upcomingEvents(now, 18);
  return {
    title,
    node: h('div', { class: 'stack' },
      h('header', { class: 'page-head' }, h('h1', {}, title), h('p', { class: 'muted' }, tr(`Бүгін ${formatHijri(toHijri(now))}`, `Сегодня ${formatHijri(toHijri(now))}`))),
      h('div', { class: 'list' }, events.map((e) => {
        const left = diffDays(now, e.date);
        return h('div', { class: 'row' },
          h('span', { class: 'row-text' },
            h('strong', {}, tr(...e.name)),
            h('span', { class: 'muted' }, e.night
              ? nightOf(addDays(e.date, -1), e.date)
              : `${formatDate(e.date, true)}, ${weekday(e.date)}`),
            h('span', { class: 'muted' }, formatHijri(e.hijri), !e.official && tr(' (болжамды)', ' (предварительно)'))),
          h('span', { class: 'time small' }, left === 0 ? tr('Бүгін', 'Сегодня') : days(left)));
      })),
      h('p', { class: 'muted' }, tr('2027 жылғы күндер – ҚМДБ бекіткен кесте бойынша. «Болжамды» деп белгіленгендері Умм әл-Құра күнтізбесі бойынша есептелген, бір күнге ауысуы мүмкін.', 'Даты 2027 года – по таблице ДУМК. Отмеченные «предварительно» вычислены по календарю Умм аль-Кура и могут сдвинуться на день.'))),
  };
}
