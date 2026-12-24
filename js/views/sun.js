import { h, svg } from '../dom.js';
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

const two = (n) => String(n).padStart(2, '0');
export const clock = (left) => [`${Math.floor(left / 3600)}:${two(Math.floor(left / 60) % 60)}`, h('small', {}, `:${two(left % 60)}`)];

export function sunScene(times, minutes) {
  const rise = minutesOf(times.sunrise);
  const set = minutesOf(times.maghrib);
  const noon = (rise + set) / 2;
  const height = (m) => Math.cos((2 * Math.PI * (m - noon)) / DAY);
  const spot = (m) => {
    const at = ((m - noon + DAY * 1.5) % DAY) / DAY;
    return [at * 100, 50 - 38 * height(m)];
  };
  const horizon = spot(rise)[1];
  const curve = (from, to) => Array.from({ length: 61 }, (_, i) => {
    const m = from + ((to - from) * i) / 60;
    return `${((m - noon) / DAY) * 100 + 50} ${50 - 38 * height(m)}`;
  }).join(' L');
  const start = noon - DAY / 2;
  const place = ([x, y]) => ({ left: `${x}%`, top: `${y}%` });
  const now = start + (spot(minutes)[0] / 100) * DAY;
  return h('div', { class: `scene${set - rise > 780 ? ' long' : ''}`, 'aria-hidden': 'true' },
    svg('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none' },
      svg('path', { class: 'scene-day', d: `M${curve(rise, set)} Z` }),
      svg('path', { class: 'scene-ground', d: `M0 ${horizon} H100 V100 H0 Z` }),
      svg('path', { class: 'scene-horizon', d: `M0 ${horizon} H100` }),
      svg('path', { class: 'scene-path', d: `M${curve(start, start + DAY)}` }),
      minutes >= 0 && svg('path', { class: 'scene-done', d: `M${curve(start, now)}` })),
    TIMES.map((key) => h('span', { class: 'scene-mark', style: place(spot(minutesOf(times[key]))) })),
    ['sunrise', 'maghrib'].map((key) => h('span', { class: `scene-time ${key}`, style: place(spot(minutesOf(times[key]))) }, times[key])),
    minutes >= 0 && h('span', { class: minutes >= rise && minutes <= set ? 'scene-sun' : 'scene-sun moon', style: place(spot(minutes)) }));
}
