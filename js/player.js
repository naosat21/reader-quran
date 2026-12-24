import { dropdown, h, icon, iconButton, openSheet, segmented, toast, toggle } from './dom.js';
import { getAyah, index, refTitle, surahName } from './data.js';
import { tr } from './i18n.js';
import { RECITERS, save, state } from './store.js';

const audio = new Audio();
const upcoming = new Audio();
upcoming.preload = 'auto';
const listeners = new Set();
const session = { s: 0, a: 0, from: 1, to: 0, repeat: 1, round: 1, rate: 1, loop: false, intro: false, sleepAt: 0 };
let bar;
let barProgress;
let barTime;
let barSeek;

const reciter = () => RECITERS.find((r) => r[0] === state.reciter);
const count = () => index.surahs[session.s - 1].count;
const globalNumber = (s, a) => index.surahs[s - 1].first + a - 1;
const fileUrl = (number) => `https://cdn.islamic.network/quran/audio/${reciter()[1]}/${reciter()[0]}/${number}.mp3`;
const needsIntro = (s, a, to) => a === 1 && to > 1 && s !== 1 && s !== 9;
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const played = () => (audio.duration > 0 ? audio.currentTime / audio.duration : 0);

export const current = () => ({ s: session.s, a: session.a, playing: Boolean(session.s) && !audio.paused });

export function onChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify() {
  const now = current();
  renderBar();
  listeners.forEach((listener) => listener(now));
}

function describe() {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: refTitle(session.s, session.a),
    artist: reciter()[2],
    album: tr('Құран Кәрім', 'Священный Коран'),
    artwork: [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }],
  });
}

function fail() {
  toast(tr('Аудио жүктелмеді. Интернетті тексеріңіз.', 'Аудио не загрузилось. Проверьте интернет.'));
  notify();
}

function start() {
  audio.src = fileUrl(session.intro ? 1 : globalNumber(session.s, session.a));
  audio.playbackRate = session.rate;
  audio.play().catch((error) => {
    if (error.name !== 'AbortError') fail();
  });
  if (session.intro) upcoming.src = fileUrl(globalNumber(session.s, session.a));
  else if (session.a < session.to) upcoming.src = fileUrl(globalNumber(session.s, session.a + 1));
  describe();
  notify();
}

export function play(s, a, to = index.surahs[s - 1].count) {
  Object.assign(session, { s, a, from: a, to, round: 1, loop: false, intro: needsIntro(s, a, to) });
  start();
}

export function playPause() {
  if (audio.paused) audio.play().catch(fail);
  else audio.pause();
}

export function stop() {
  audio.pause();
  audio.removeAttribute('src');
  Object.assign(session, { s: 0, sleepAt: 0 });
  notify();
}

function step(delta) {
  const a = session.a + delta;
  if (!session.s || a < 1 || a > count()) return;
  Object.assign(session, { a, round: 1, intro: false, from: Math.min(session.from, a), to: Math.max(session.to, a) });
  start();
}

function advance() {
  if (session.intro) session.intro = false;
  else if (session.round < session.repeat) session.round += 1;
  else if (session.a < session.to) Object.assign(session, { a: session.a + 1, round: 1 });
  else if (session.loop) Object.assign(session, { a: session.from, round: 1 });
  else if (state.autoNext && session.from < session.to && session.to === count() && session.s < 114) {
    play(session.s + 1, 1);
    return;
  } else {
    stop();
    return;
  }
  start();
}

export const reciterList = (changed) =>
  h('div', { class: 'list' }, RECITERS.map(([id, , ...names]) =>
    h('button', {
      type: 'button', class: 'row', 'aria-pressed': String(id === state.reciter), click: () => {
        save({ reciter: id });
        changed();
      },
    }, h('span', { class: 'row-text' }, tr(...names)), id === state.reciter && icon('check'))));

const playButton = (className) => iconButton(audio.paused ? 'play' : 'pause', audio.paused ? tr('Ойнату', 'Слушать') : tr('Кідірту', 'Пауза'), playPause, { class: className });

function rangeSettings(redraw) {
  const select = (label, value, change) => h('div', { class: 'select-label' }, h('span', { class: 'muted' }, label),
    dropdown(label, Array.from({ length: count() }, (_, i) => [i + 1, String(i + 1)]), value, change));
  const apply = (from, to) => {
    Object.assign(session, { from: Math.min(from, to), to: Math.max(from, to), round: 1, intro: false });
    if (session.a < session.from || session.a > session.to) {
      session.a = session.from;
      start();
    }
    redraw();
  };
  return [
    h('div', { class: 'range-row' },
      select(tr('Аяттан', 'С аята'), session.from, (from) => apply(from, session.to)),
      select(tr('Аятқа дейін', 'По аят'), session.to, (to) => apply(session.from, to))),
    h('div', { class: 'list' },
      toggle(tr('Осы бөлікті қайталап тыңдау', 'Повторять отрывок по кругу'), session.loop, (loop) => {
        session.loop = loop;
      }),
      toggle(tr('Соңында келесі сүреге өту', 'В конце переходить к следующей суре'), state.autoNext, (autoNext) => save({ autoNext }))),
  ];
}

export function openPlayer() {
  const arabic = h('p', { class: 'arabic', lang: 'ar', dir: 'rtl' });
  const translation = h('p', { class: 'translation' });
  const title = h('p', { class: 'now-title' });
  const elapsed = h('span', {}, '0:00');
  const total = h('span', {}, '0:00');
  const seek = h('input', { type: 'range', class: 'slider', min: 0, max: 1000, value: '0', 'aria-label': tr('Аят ішінде жылжыту', 'Перемотка внутри аята'), input: () => {
    if (audio.duration > 0) audio.currentTime = (seek.value / 1000) * audio.duration;
  } });
  const controls = h('div', { class: 'now-controls' });
  const settings = h('div', { class: 'stack' });
  let shown = '';
  let close = () => {};

  const progress = () => {
    seek.value = String(Math.round(played() * 1000));
    seek.style.setProperty('--value', `${played() * 100}%`);
    elapsed.textContent = clock(audio.currentTime || 0);
    total.textContent = clock(audio.duration || 0);
  };

  const drawSettings = () => {
    const minutes = session.sleepAt ? Math.max(1, Math.ceil((session.sleepAt - Date.now()) / 60000)) : 0;
    settings.replaceChildren(
      h('h3', {}, tr('Тыңдайтын бөлік', 'Отрывок')), ...rangeSettings(drawSettings),
      h('h3', {}, tr('Әр аятты қайталау', 'Повтор каждого аята')),
      segmented(tr('Қайталау', 'Повтор'), [1, 2, 3, 5, 10].map((n) => [n, `${n}×`]), session.repeat, (repeat) => {
        Object.assign(session, { repeat, round: 1 });
        drawSettings();
      }),
      h('h3', {}, tr('Жылдамдық', 'Скорость')),
      segmented(tr('Жылдамдық', 'Скорость'), [[0.75, '0,75'], [1, '1'], [1.25, '1,25'], [1.5, '1,5']], session.rate, (rate) => {
        session.rate = rate;
        audio.playbackRate = rate;
        drawSettings();
      }),
      h('h3', {}, minutes ? tr(`Ұйқы таймері: ${minutes} мин қалды`, `Таймер сна: осталось ${minutes} мин`) : tr('Ұйқы таймері', 'Таймер сна')),
      segmented(tr('Ұйқы таймері', 'Таймер сна'), [[0, tr('Жоқ', 'Нет')], [10, '10'], [20, '20'], [30, '30'], [60, '60']], session.sleepAt ? null : 0, (n) => {
        session.sleepAt = n ? Date.now() + n * 60000 : 0;
        if (n) toast(tr(`${n} минуттан кейін тоқтайды`, `Остановится через ${n} минут`));
        drawSettings();
      }),
      h('h3', {}, tr('Қари', 'Чтец')),
      reciterList(() => {
        drawSettings();
        start();
      }));
  };

  const draw = async (now) => {
    if (!now.s) {
      close();
      return;
    }
    const ref = session.intro ? '1:1' : `${now.s}:${now.a}`;
    title.textContent = session.intro ? tr('Бисмилла', 'Бисмилля') : refTitle(now.s, now.a);
    controls.replaceChildren(
      iconButton('prev', tr('Алдыңғы аят', 'Предыдущий аят'), () => step(-1), { disabled: now.a <= 1 }),
      playButton('icon-btn primary big'),
      iconButton('next', tr('Келесі аят', 'Следующий аят'), () => step(1), { disabled: now.a >= count() }));
    if (shown === ref) return;
    shown = ref;
    const ayah = await getAyah(ref);
    if (shown !== ref) return;
    arabic.textContent = ayah.ar;
    translation.textContent = ayah.text;
    drawSettings();
  };

  const off = onChange(draw);
  audio.addEventListener('timeupdate', progress);
  close = openSheet(tr('Тыңдау', 'Прослушивание'), tr('Жабу', 'Закрыть'), () => {
    draw(current());
    progress();
    return h('div', { class: 'stack now' },
      h('div', { class: 'now-text' }, title, arabic, translation),
      h('div', {}, seek, h('div', { class: 'now-times muted' }, elapsed, total)), controls, settings);
  }, {
    className: 'tall drawer', onClose: () => {
      off();
      audio.removeEventListener('timeupdate', progress);
    },
  });
}

function renderBar() {
  const active = Boolean(session.s);
  bar.hidden = !active;
  document.body.classList.toggle('has-player', active);
  if (!active) {
    bar.replaceChildren();
    return;
  }
  barProgress = h('span', { class: 'player-progress', 'aria-hidden': 'true', style: { transform: `scaleX(${played()})` } });
  barTime = h('span', { class: 'muted' });
  barSeek = h('input', { type: 'range', class: 'slider', min: 0, max: 1000, 'aria-label': tr('Аят ішінде жылжыту', 'Перемотка внутри аята'), input: () => {
    if (audio.duration > 0) audio.currentTime = (barSeek.value / 1000) * audio.duration;
  } });
  bar.replaceChildren(
    h('button', { type: 'button', class: 'player-title', 'aria-label': tr(`${refTitle(session.s, session.a)}. Ойнатқышты ашу`, `${refTitle(session.s, session.a)}. Открыть плеер`), click: openPlayer },
      h('strong', {}, surahName(session.s)),
      h('span', {}, session.intro ? tr('Бисмилла', 'Бисмилля') : tr(`${session.a}-аят`, `Аят ${session.a}`))),
    iconButton('prev', tr('Алдыңғы аят', 'Предыдущий аят'), () => step(-1), { class: 'icon-btn wide-only', disabled: session.a <= 1 }),
    playButton('icon-btn primary'),
    iconButton('next', tr('Келесі аят', 'Следующий аят'), () => step(1), { disabled: session.a >= count() }),
    h('div', { class: 'player-seek wide-only' }, barSeek, barTime),
    iconButton('sliders', tr('Ойнатқыш баптаулары', 'Настройки плеера'), openPlayer, { class: 'icon-btn wide-only' }),
    iconButton('x', tr('Тоқтату', 'Остановить'), stop),
    barProgress);
  showTime();
}

function showTime() {
  barSeek.value = String(Math.round(played() * 1000));
  barSeek.style.setProperty('--value', `${played() * 100}%`);
  barTime.textContent = `${clock(audio.currentTime || 0)} / ${clock(audio.duration || 0)}`;
}

function tick() {
  if (barProgress) {
    barProgress.style.transform = `scaleX(${played()})`;
    showTime();
  }
  if (session.sleepAt && Date.now() >= session.sleepAt) {
    session.sleepAt = 0;
    audio.pause();
  }
}

export function initPlayer(node) {
  bar = node;
  audio.addEventListener('ended', advance);
  audio.addEventListener('play', notify);
  audio.addEventListener('pause', () => !audio.ended && notify());
  audio.addEventListener('timeupdate', tick);
  audio.addEventListener('error', () => audio.getAttribute('src') && fail());
  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('play', playPause);
    navigator.mediaSession.setActionHandler('pause', playPause);
    navigator.mediaSession.setActionHandler('previoustrack', () => step(-1));
    navigator.mediaSession.setActionHandler('nexttrack', () => step(1));
  }
  renderBar();
}
