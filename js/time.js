import { loadCalendar } from './data.js';

const DAY = 86400000;
const ISLAMIC_EPOCH = Date.UTC(622, 6, 19);
let official = { months: [], end: '' };

export const iso = (date) => date.toISOString().slice(0, 10);
export const addDays = (date, n) => iso(new Date(Date.parse(date) + n * DAY));
export const diffDays = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);
export const minutesOf = (time) => +time.slice(0, 2) * 60 + +time.slice(3, 5);

export async function loadHijri() {
  official = await loadCalendar();
}

const umalqura = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });

function calculated(date) {
  const parts = Object.fromEntries(umalqura.formatToParts(new Date(date)).map((p) => [p.type, parseInt(p.value, 10)]));
  return { y: parts.year, m: parts.month, d: parts.day, official: false };
}

export function toHijri(date) {
  const { months, end } = official;
  if (months.length && date >= months[0][2] && date < end) {
    const [y, m, start] = months.findLast((x) => x[2] <= date);
    return { y, m, d: diffDays(start, date) + 1, official: true };
  }
  return calculated(date);
}

export function monthStart(year, month) {
  const known = official.months.find(([y, m]) => y === year && m === month);
  if (known) return { date: known[2], official: true };
  const guess = iso(new Date(ISLAMIC_EPOCH + ((year - 1) * 354.367 + (month - 1) * 29.53) * DAY));
  for (let i = -6; i <= 6; i++) {
    const date = addDays(guess, i);
    const x = calculated(date);
    if (x.y === year && x.m === month && x.d === 1) return { date, official: false };
  }
  return { date: guess, official: false };
}

export function ramadan(year) {
  const start = monthStart(year, 9);
  const end = monthStart(year, 10);
  return { year, start: start.date, eid: end.date, length: diffDays(start.date, end.date), official: start.official && end.official };
}

export function currentRamadan(today) {
  const { y } = toHijri(today);
  const current = ramadan(y);
  return today < current.eid ? current : ramadan(y + 1);
}

const EVENTS = [
  [1, 10, 0, ['Ашура күні', 'День Ашура']],
  [3, 12, 1, ['Мәуліт', 'Мавлид']],
  [7, 27, 1, ['Миғраж', 'Мирадж']],
  [8, 15, 1, ['Бараат түні', 'Ночь Бараат']],
  [9, 1, 0, ['Оразаның басталуы', 'Начало Рамадана']],
  [9, 27, 1, ['Қадір түні', 'Ночь Кадыр']],
  [10, 1, 0, ['Ораза айт', 'Ораза айт']],
  [12, 9, 0, ['Арапа күні', 'День Арафа']],
  [12, 10, 0, ['Құрбан айт', 'Курбан айт']],
];

export function eventOn(date) {
  const { m, d } = toHijri(date);
  return EVENTS.find((e) => e[0] === m && e[1] === d)?.[3];
}

export function upcomingEvents(today, count) {
  const { y } = toHijri(today);
  return [y, y + 1, y + 2]
    .flatMap((year) => EVENTS.map(([m, d, night, name]) => {
      const start = monthStart(year, m);
      return { date: addDays(start.date, d - 1), night: Boolean(night), name, hijri: { y: year, m, d }, official: start.official };
    }))
    .filter((e) => e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, count);
}
