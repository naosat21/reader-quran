import { keepAwake } from '../chrome.js';
import { now as exact } from '../clock.js';
import { h, icon, iconButton, ornament } from '../dom.js';
import { getAyah, refTitle } from '../data.js';
import { formatDate, formatHijri, prayerName, tr, untilPrayer, weekday } from '../i18n.js';
import { dayTimes, nextPrayer, nowAt, TIMES } from '../prayer.js';
import { state } from '../store.js';
import { minutesOf, toHijri } from '../time.js';
import { dailyRef } from './home.js';
import { choosePlace } from './place.js';
import { clock, skyAt } from './sun.js';

const SOON = 300;
const ENTERED = 60;
const IDLE = 4000;
const SHIFTS = [[0, 0], [6, 4], [-5, 7], [8, -5], [-7, -4], [3, 8]];
const two = (n) => String(n).padStart(2, '0');

export default async function screen({ refresh }) {
  const title = tr('Мешіт экраны', 'Экран для мечети');
  const place = h('strong', { class: 'screen-place' });
  const day = h('span', {});
  const hijri = h('span', {});
  const label = h('p', { class: 'screen-label' });
  const main = h('p', { class: 'screen-clock' });
  const side = h('p', { class: 'screen-left' });
  const times = h('div', { class: 'screen-times' });
  const verse = h('p', { class: 'screen-verse' });
  const inner = h('div', { class: 'screen-inner' }, h('header', {}, place, h('div', {}, day, hijri)), h('div', { class: 'screen-main' }, label, main, side), times, verse);
  const full = h('span', { class: 'slot' });
  const leave = () => {
    location.hash = '#/prayer';
  };
  const drawFull = () => full.replaceChildren(document.documentElement.requestFullscreen
    ? iconButton(document.fullscreenElement ? 'shrink' : 'expand', document.fullscreenElement ? tr('Толық экраннан шығу', 'Выйти из полного экрана') : tr('Толық экран', 'На весь экран'), () => {
      const action = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
      action.catch(() => {});
    }) : '');
  const node = h('div', { class: 'screen', 'data-sky': 'night' }, ornament(), ornament('end'), inner,
    h('div', { class: 'screen-tools' }, full, iconButton('x', tr('Жабу', 'Закрыть'), leave)));
  if (!state.place) {
    main.classList.add('ask');
    main.append(h('button', { type: 'button', class: 'btn light', click: () => choosePlace(refresh) }, icon('pin'), tr('Қаланы таңдау', 'Выбрать город')));
  }

  let next = null;
  let end = 0;
  let date = '';
  let minute = -1;
  let loading = false;
  let alive = true;
  let timer;
  let idle;

  async function load() {
    if (loading) return;
    loading = true;
    try {
      const value = await nextPrayer(state.place);
      if (!alive) return;
      next = value;
      end = exact() + next.left * 1000;
      node.dataset.sky = skyAt(next.times, next.now.minutes);
      times.replaceChildren(...TIMES.map((key) => h('div', { class: key === next.key && next.time === next.times[key] ? 'on' : '' }, h('span', {}, key === 'sunrise' ? tr('Күн', 'Восход') : prayerName(key)), h('strong', {}, next.times[key]))));
      if (date !== next.now.date) {
        date = next.now.date;
        day.textContent = `${weekday(date)}, ${formatDate(date)}`;
        hijri.textContent = formatHijri(toHijri(date));
        const ayah = await getAyah(dailyRef(date)).catch(() => getAyah('1:1'));
        verse.textContent = `${ayah.text.trim()} (${refTitle(ayah.s, ayah.a)})`;
      }
    } catch {
      if (!next) side.textContent = tr('Уақыт жүктелмеді. Интернетті тексеріңіз.', 'Время не загрузилось. Проверьте интернет.');
    } finally {
      loading = false;
    }
  }

  const entered = (seconds) => TIMES.find((key) => key !== 'sunrise' && seconds >= minutesOf(next.times[key]) * 60 && seconds < minutesOf(next.times[key]) * 60 + ENTERED);

  function draw() {
    const { minutes, seconds } = nowAt(state.place);
    const wall = `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
    const left = next ? Math.max(0, Math.round((end - exact()) / 1000)) : 0;
    const current = next && entered(seconds);
    const soon = !current && next && left <= SOON;
    node.classList.toggle('soon', Boolean(soon || current));
    if (current) {
      label.textContent = tr('Намаз уақыты кірді', 'Наступило время намаза');
      main.replaceChildren(prayerName(current));
      side.textContent = next.times[current];
    } else if (soon) {
      label.textContent = untilPrayer(next.key);
      main.replaceChildren(`${Math.floor(left / 60)}:${two(left % 60)}`);
      side.textContent = tr(`Қазір ${wall}`, `Сейчас ${wall}`);
    } else {
      label.textContent = '';
      main.replaceChildren(wall, h('small', {}, two(seconds % 60)));
      if (next) side.replaceChildren(h('span', {}, untilPrayer(next.key)), h('strong', {}, clock(left)));
    }
    main.classList.toggle('word', Boolean(current));
    if (Math.floor(minutes) !== minute || (next && left === 0)) {
      if (minute !== minutes) {
        const [x, y] = SHIFTS[minutes % SHIFTS.length];
        inner.style.translate = `${x}px ${y}px`;
      }
      minute = minutes;
      load();
    }
    timer = setTimeout(draw, 1000 - (exact() % 1000) + 5);
  }

  const wake = () => {
    node.classList.remove('idle');
    clearTimeout(idle);
    idle = setTimeout(() => node.classList.add('idle'), IDLE);
  };
  const keys = (e) => {
    if (document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape' && !document.fullscreenElement) leave();
    else if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey) full.querySelector('button')?.click();
  };
  const events = [['pointermove', wake], ['pointerdown', wake], ['keydown', wake], ['keydown', keys]];
  let release = () => {};
  drawFull();
  if (state.place) {
    place.textContent = state.place.name;
    await dayTimes(state.place, nowAt(state.place).date).catch(() => null);
  }
  return {
    title,
    node,
    mounted: () => {
      document.body.classList.add('screen-open');
      release = keepAwake(0);
      events.forEach(([name, action]) => addEventListener(name, action));
      document.addEventListener('fullscreenchange', drawFull);
      wake();
      if (state.place) load().then(() => alive && draw());
    },
    destroy: () => {
      alive = false;
      clearTimeout(timer);
      clearTimeout(idle);
      release();
      events.forEach(([name, action]) => removeEventListener(name, action));
      document.removeEventListener('fullscreenchange', drawFull);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      document.body.classList.remove('screen-open');
    },
  };
}
