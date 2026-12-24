import { download } from './dom.js';
import { toUtc } from './prayer.js';

const stamp = (date) => `${date.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
const escapeText = (text) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

export function downloadCalendar(name, place, events) {
  const lines = events.flatMap(({ date, time, title, alarm }) => {
    const start = toUtc(date, time, place);
    return [
      'BEGIN:VEVENT',
      `UID:${date}-${time.replace(':', '')}-${place.lat}-${place.lng}@quran-kk`,
      `DTSTAMP:${stamp(new Date())}`,
      `DTSTART:${stamp(start)}`,
      'DURATION:PT10M',
      `SUMMARY:${escapeText(title)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeText(title)}`,
      `TRIGGER:-PT${alarm}M`,
      'END:VALARM',
      'END:VEVENT',
    ];
  });
  const file = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//quran-kk//KK', 'CALSCALE:GREGORIAN', ...lines, 'END:VCALENDAR', ''].join('\r\n');
  download(name, 'text/calendar;charset=utf-8', file);
}
