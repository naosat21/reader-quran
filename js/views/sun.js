import { svg } from '../dom.js';
import { TIMES } from '../prayer.js';
import { minutesOf } from '../time.js';

const SKY = { fajr: 'dawn', sunrise: 'day', dhuhr: 'day', asr: 'day', maghrib: 'dusk', isha: 'night' };
const DAY = 1440;

export const skyAt = (times, minutes) => SKY[TIMES.findLast((k) => minutesOf(times[k]) <= minutes)] || 'night';

export function sunArc(times, minutes, height = 78) {
  const base = height + 14;
  const rise = minutesOf(times.sunrise);
  const set = minutesOf(times.maghrib);
  const isDay = minutes >= rise && minutes <= set;
  const progress = isDay ? (minutes - rise) / (set - rise) : ((minutes - set + DAY) % DAY) / (DAY - set + rise);
  const point = (p) => {
    const angle = Math.PI * (1 - p);
    return [160 + 140 * Math.cos(angle), base - height * Math.sin(angle)];
  };
  const marks = isDay || minutes < 0 ? ['sunrise', 'dhuhr', 'asr', 'maghrib'].map((key) => (minutesOf(times[key]) - rise) / (set - rise)) : [0, 1];
  const [x, y] = point(progress);
  return svg('svg', { class: 'arc', viewBox: `0 0 320 ${base + 12}`, 'aria-hidden': 'true' },
    svg('path', { class: 'arc-line', d: `M20 ${base} A140 ${height} 0 0 1 300 ${base}` }),
    minutes >= 0 && svg('path', { class: 'arc-done', d: `M20 ${base} A140 ${height} 0 0 1 ${x} ${y}` }),
    marks.map((p) => {
      const [cx, cy] = point(p);
      return svg('circle', { class: 'arc-mark', cx, cy, r: 3.5 });
    }),
    minutes >= 0 && svg('circle', { class: isDay ? 'arc-sun' : 'arc-moon', cx: x, cy: y, r: 9 }));
}
