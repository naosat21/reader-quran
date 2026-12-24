import { dayCell, h, link, svg } from '../dom.js';
import { getAyah, index, readHref, refTitle, surahName } from '../data.js';
import { ayahs, formatDate, prayerName, tr } from '../i18n.js';
import { dayTimes, distance, TIMES } from '../prayer.js';
import { state } from '../store.js';
import { addDays, diffDays } from '../time.js';
import { DUAS } from './duas.js';
import { bearing, KAABA } from './qibla.js';
import { ayahActions, dayName } from './shared.js';
import { phraseName } from './tasbih.js';

const OFTEN = [36, 67, 18, 55, 56, 1];

const titled = (title, href, more) => h('header', { class: 'widget-head' }, h('h2', {}, title), link(href, { class: 'ref' }, more));

const ayahCard = (title, ayah) => h('section', { class: 'card daily' },
  h('h2', {}, title),
  h('p', { class: 'arabic', lang: 'ar', dir: 'rtl' }, ayah.ar),
  h('p', { class: 'translation' }, ayah.text),
  h('footer', { class: 'actions' }, link(`#/quran/${ayah.s}/${ayah.a}`, { class: 'ref' }, refTitle(ayah.s, ayah.a)), ayahActions(ayah)));

export async function weekCard(date) {
  if (!state.place) return null;
  const dates = Array.from({ length: 7 }, (_, i) => addDays(date, i));
  const rows = await Promise.all(dates.map((d) => dayTimes(state.place, d))).catch(() => null);
  return rows && h('section', { class: 'card times week' },
    titled(tr('Апталық намаз кестесі', 'Намаз на неделю'), '#/prayer', tr('Айлық кесте', 'На месяц')),
    h('table', {},
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, tr('Күні', 'День')), TIMES.map((k) => h('th', { scope: 'col' }, k === 'sunrise' ? tr('Күн', 'Восх.') : prayerName(k))))),
      h('tbody', {}, dates.map((d, i) => h('tr', { class: i === 0 && 'today' },
        h('th', { scope: 'row' }, dayCell(+d.slice(8), dayName(d), formatDate(d))),
        TIMES.map((k) => h('td', { class: k === 'sunrise' ? 'faint' : 'strong' }, rows[i][k])))))));
}

export const duaCard = async (date) =>
  ayahCard(tr('Бүгінгі дұға', 'Дуа дня'), await getAyah(DUAS[Math.abs(diffDays('2026-01-01', date)) % DUAS.length]));

export const surahsCard = () => h('section', { class: 'card' },
  titled(tr('Жиі оқылатын сүрелер', 'Часто читают'), '#/quran', tr('Барлығы', 'Все')),
  h('div', { class: 'often' },
    OFTEN.map((s) => link(readHref(s), { class: 'often-item' },
      h('span', { class: 'surah-ar', lang: 'ar', dir: 'rtl' }, index.surahs[s - 1].ar), h('strong', {}, surahName(s)), h('span', { class: 'muted' }, ayahs(index.surahs[s - 1].count))))));

export function toolCards() {
  const from = state.place && { lat: +state.place.lat, lng: +state.place.lng };
  const angle = from && bearing(from);
  const { count, target, phrase } = state.tasbih;
  return h('div', { class: 'tools' },
    link('#/qibla', { class: 'card tool' },
      svg('svg', { viewBox: '0 0 100 100', class: 'tool-dial', 'aria-hidden': 'true' },
        svg('circle', { cx: 50, cy: 50, r: 46, class: 'ring-track' }),
        from && svg('path', { d: 'M50 14 L62 58 L50 50 L38 58 Z', class: 'needle', transform: `rotate(${angle} 50 50)` })),
      h('span', { class: 'muted' }, tr('Құбыла', 'Кибла')),
      h('strong', {}, from ? `${Math.round(angle)}°, ${Math.round(distance(from, KAABA))}\u00a0км` : tr('Қаланы таңдаңыз', 'Выберите город'))),
    link('#/tasbih', { class: 'card tool' },
      h('span', { class: 'tool-count' }, count, target > 0 && h('small', {}, `/${target}`)),
      h('span', { class: 'muted' }, tr('Тәсбих', 'Тасбих')),
      h('strong', {}, phraseName(phrase))));
}
