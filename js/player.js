import { h, icon, iconButton, openSheet, segmented, toast } from './dom.js';
import { index, refTitle, surahName } from './data.js';
import { tr } from './i18n.js';
import { RECITERS, save, state } from './store.js';

const audio = new Audio();
const upcoming = new Audio();
upcoming.preload = 'auto';
const listeners = new Set();
const session = { s: 0, a: 0, from: 1, to: 0, repeat: 1, round: 1, rate: 1, intro: false };
let bar;

const fileUrl = (number) => {
  const [id, bitrate] = RECITERS.find((r) => r[0] === state.reciter);
  return `https://cdn.islamic.network/quran/audio/${bitrate}/${id}/${number}.mp3`;
};
const globalNumber = (s, a) => index.surahs[s - 1].first + a - 1;

export const current = () => ({ s: session.s, a: session.a, playing: Boolean(session.s) && !audio.paused });

export function onChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify() {
  const now = current();
  listeners.forEach((listener) => listener(now));
  renderBar();
}

function describe() {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: refTitle(session.s, session.a),
    artist: RECITERS.find((r) => r[0] === state.reciter)[2],
    album: tr('Құран Кәрім', 'Священный Коран'),
    artwork: [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }],
  });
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

function fail() {
  toast(tr('Аудио жүктелмеді. Интернетті тексеріңіз.', 'Аудио не загрузилось. Проверьте интернет.'));
  notify();
}

export function play(s, a, to = index.surahs[s - 1].count) {
  Object.assign(session, { s, a, from: a, to, round: 1, intro: a === 1 && to > 1 && s !== 1 && s !== 9 });
  start();
}

export function playPause() {
  if (audio.paused) audio.play().catch(fail);
  else audio.pause();
}

export function stop() {
  audio.pause();
  audio.removeAttribute('src');
  session.s = 0;
  notify();
}

function step(delta) {
  const a = session.a + delta;
  if (a < 1 || a > index.surahs[session.s - 1].count) return;
  Object.assign(session, { a, round: 1, intro: false, to: Math.max(session.to, a) });
  start();
}

function advance() {
  if (session.intro) session.intro = false;
  else if (session.round < session.repeat) session.round += 1;
  else if (session.a < session.to) Object.assign(session, { a: session.a + 1, round: 1 });
  else {
    stop();
    return;
  }
  start();
}

function options() {
  openSheet(tr('Тыңдау баптаулары', 'Настройки прослушивания'), tr('Жабу', 'Закрыть'), () => {
    const body = h('div', { class: 'stack' });
    const draw = () => body.replaceChildren(
      h('h3', {}, tr('Әр аятты қайталау', 'Повтор каждого аята')),
      segmented(tr('Қайталау', 'Повтор'), [[1, '1'], [2, '2'], [3, '3'], [5, '5'], [10, '10']], session.repeat, (repeat) => {
        session.repeat = repeat;
        draw();
      }),
      h('h3', {}, tr('Жылдамдық', 'Скорость')),
      segmented(tr('Жылдамдық', 'Скорость'), [[0.75, '0,75'], [1, '1'], [1.25, '1,25'], [1.5, '1,5']], session.rate, (rate) => {
        session.rate = rate;
        audio.playbackRate = rate;
        draw();
      }),
      h('h3', {}, tr('Қари', 'Чтец')),
      reciterList(() => {
        draw();
        if (session.s) start();
      }));
    draw();
    return body;
  });
}

export const reciterList = (changed) =>
  h('div', { class: 'list' }, RECITERS.map(([id, , name]) =>
    h('button', {
      type: 'button', class: 'row', 'aria-pressed': String(id === state.reciter), click: () => {
        save({ reciter: id });
        changed();
      },
    }, h('span', { class: 'row-text' }, name), id === state.reciter && icon('check'))));

function renderBar() {
  bar.hidden = !session.s;
  document.body.classList.toggle('has-player', Boolean(session.s));
  if (!session.s) {
    bar.replaceChildren();
    return;
  }
  const label = audio.paused ? tr('Ойнату', 'Слушать') : tr('Кідірту', 'Пауза');
  bar.replaceChildren(
    h('a', { class: 'player-title', href: `#/quran/${session.s}/${session.a}` },
      h('strong', {}, surahName(session.s)),
      h('span', {}, session.intro ? tr('Бисмилла', 'Бисмилля') : tr(`${session.a}-аят`, `Аят ${session.a}`))),
    iconButton('prev', tr('Алдыңғы аят', 'Предыдущий аят'), () => step(-1), { disabled: session.a <= 1 }),
    iconButton(audio.paused ? 'play' : 'pause', label, playPause, { class: 'icon-btn primary' }),
    iconButton('next', tr('Келесі аят', 'Следующий аят'), () => step(1), { disabled: session.a >= index.surahs[session.s - 1].count }),
    iconButton('sliders', tr('Тыңдау баптаулары', 'Настройки прослушивания'), options),
    iconButton('x', tr('Тоқтату', 'Остановить'), stop));
}

export function initPlayer(node) {
  bar = node;
  audio.addEventListener('ended', advance);
  audio.addEventListener('play', notify);
  audio.addEventListener('pause', notify);
  audio.addEventListener('error', () => audio.getAttribute('src') && fail());
  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('play', playPause);
    navigator.mediaSession.setActionHandler('pause', playPause);
    navigator.mediaSession.setActionHandler('previoustrack', () => step(-1));
    navigator.mediaSession.setActionHandler('nexttrack', () => step(1));
  }
  renderBar();
}
