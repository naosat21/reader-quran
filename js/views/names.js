import { h, icon, link, panelTool, ringDial, toast } from '../dom.js';
import { loadNames } from '../data.js';
import { tr } from '../i18n.js';
import { current, onChange, playPause } from '../player.js';
import { printButton, setCards } from '../print.js';
import { fold, foldArabic, isArabic } from '../search.js';
import { state } from '../store.js';

const TOTAL = 99;
const PAUSE = 700;
const SOURCE = 'https://asyldin.kz/article/view/id/15807.html';
const RECORDINGS = 'https://commons.wikimedia.org/wiki/Special:ListFiles/Sadiqmmm';
const LICENSE = 'https://creativecommons.org/licenses/by-sa/4.0/deed.ru';
const audio = new Audio();
const upcoming = new Audio();
upcoming.preload = 'auto';

const fileUrl = (i) => `audio/names/${i + 1}.mp3`;
const outside = (href, text) => link(href, { target: '_blank', rel: 'noopener noreferrer' }, text);

export default async function names({ params }) {
  const title = tr('Алланың 99 көркем есімі', '99 прекрасных имён Аллаха');
  const items = (await loadNames()).map((x) => {
    const [name, short, text] = x[state.lang];
    return { ar: x.ar, name, short, text, needle: fold(`${name} ${short}`), letters: foldArabic(x.ar) };
  });
  let at = Math.min(TOTAL, Math.max(1, Math.trunc(+params[0]) || 1)) - 1;
  let series = false;
  let timer;

  const arabic = h('span', { class: 'name-ar', lang: 'ar', dir: 'rtl' });
  const { node: dial, fill } = ringDial('button', { type: 'button', click: () => toggle(false) }, arabic);
  const name = h('strong', {});
  const short = h('span', {});
  const text = h('p', {});
  const place = h('span', { class: 'counter-total' });
  const buttons = h('div', { class: 'panel-buttons' });
  const panel = h('section', { class: 'hero panel name-panel', 'data-sky': 'day' }, dial,
    h('div', { class: 'name-text', 'aria-live': 'polite' }, name, short, text), buttons,
    h('div', { class: 'counter-tools' },
      panelTool('back', tr('Алдыңғы', 'Назад'), () => step(-1)), place,
      panelTool('chevron', tr('Келесі', 'Дальше'), () => step(1), true)));

  const active = () => series || !audio.paused;
  const drawButtons = () => {
    const single = active() && !series;
    dial.setAttribute('aria-label', `${items[at].name}: ${active() ? tr('тоқтату', 'остановить') : tr('тыңдау', 'слушать')}`);
    dial.classList.toggle('playing', active());
    buttons.replaceChildren(
      h('button', { type: 'button', class: 'btn clear', click: () => toggle(true) }, icon(series ? 'pause' : 'repeat'), series ? tr('Тоқтату', 'Остановить') : tr('Барлығын тыңдау', 'Слушать все')),
      h('button', { type: 'button', class: 'btn light', click: () => toggle(false) }, icon(single ? 'pause' : 'play'), single ? tr('Тоқтату', 'Остановить') : tr('Тыңдау', 'Слушать')));
  };

  const rows = items.map((x, i) => h('button', { type: 'button', class: 'row name-row', click: () => choose(i) },
    h('span', { class: 'num' }, i + 1),
    h('span', { class: 'row-text' }, h('strong', {}, x.name), h('span', { class: 'muted line' }, x.short)),
    h('span', { class: 'surah-ar', lang: 'ar', dir: 'rtl' }, x.ar)));
  const list = h('div', { class: 'list picks' }, rows);
  const nothing = h('p', { class: 'muted', role: 'status', hidden: true }, tr('Мұндай есім табылмады.', 'Такого имени нет.'));
  const input = h('input', {
    type: 'search', class: 'field', maxlength: 40, autocomplete: 'off', placeholder: tr('Есімі немесе мағынасы', 'Имя или значение'), 'aria-label': tr('Есімді іздеу', 'Поиск имени'),
    input: () => {
      const query = input.value.trim();
      const wanted = isArabic(query) ? foldArabic(query) : fold(query);
      rows.forEach((row, i) => {
        row.hidden = !(String(i + 1) === query || (isArabic(query) ? items[i].letters : items[i].needle).includes(wanted));
      });
      nothing.hidden = rows.some((row) => !row.hidden);
      list.hidden = !nothing.hidden;
    },
  });

  function show(i) {
    rows[at].setAttribute('aria-pressed', 'false');
    at = (i + TOTAL) % TOTAL;
    const x = items[at];
    rows[at].setAttribute('aria-pressed', 'true');
    arabic.textContent = x.ar;
    arabic.classList.toggle('long', x.letters.length > 9);
    name.textContent = x.name;
    short.textContent = x.short;
    text.textContent = x.text;
    place.textContent = `${at + 1} / ${TOTAL}`;
    fill((at + 1) / TOTAL);
    drawButtons();
    if (panel.isConnected) history.replaceState(history.state, '', `#/names/${at + 1}`);
  }

  function halt() {
    clearTimeout(timer);
    series = false;
    audio.pause();
    drawButtons();
  }

  function start() {
    clearTimeout(timer);
    if (current().playing) playPause();
    audio.src = fileUrl(at);
    audio.play().catch((error) => {
      if (error.name === 'AbortError') return;
      halt();
      toast(tr('Аудио жүктелмеді. Интернетті тексеріңіз.', 'Аудио не загрузилось. Проверьте интернет.'));
    });
    if (series && at < TOTAL - 1) upcoming.src = fileUrl(at + 1);
    drawButtons();
  }

  function toggle(all) {
    if (active() && series === all) {
      halt();
      return;
    }
    series = all;
    start();
  }

  function step(delta) {
    const playing = active();
    show(at + delta);
    if (playing) start();
  }

  function choose(i) {
    show(i);
    start();
    if (panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ block: 'start' });
  }

  const ended = () => {
    if (!series) return;
    if (at === TOTAL - 1) {
      halt();
      return;
    }
    timer = setTimeout(() => {
      show(at + 1);
      start();
    }, PAUSE);
  };
  const keys = (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (move && !document.querySelector('dialog[open]') && !e.target.closest('input')) step(move);
  };
  audio.addEventListener('play', drawButtons);
  audio.addEventListener('pause', drawButtons);
  audio.addEventListener('ended', ended);
  addEventListener('keydown', keys);
  const off = onChange((now) => now.playing && active() && halt());
  const drop = setCards({ name: title, title, lines: [tr('Құран Кәрім, 7:180', 'Священный Коран, 7:180')], items, notes: tr('Дереккөз: asyldin.kz, ықшамдалған', 'Источник: asyldin.kz, сокращено; перевод наш') });
  show(at);

  return {
    title,
    node: h('div', { class: 'stack' },
      h('header', { class: 'page-head' }, h('h1', {}, title), h('p', { class: 'muted' },
        tr('Құранда: «Алланың көркем есімдері бар, Оған сол есімдермен дұға қылыңдар» деген мағынада айтылған. ', 'В Коране говорится, что у Аллаха самые прекрасные имена и взывать к Нему следует посредством их. '), link('#/quran/7/180', { class: 'text-link' }, tr('Ағраф, 7:180', 'Аль-Араф, 7:180')))),
      h('div', { class: 'two' }, panel, h('div', { class: 'stack side' },
        h('div', { class: 'search' }, icon('search'), input), list, nothing, printButton(),
        h('section', { class: 'card stack credits' }, h('h2', {}, tr('Дереккөздер', 'Источники')),
          h('p', { class: 'muted' }, tr('Есімдер мен мағыналар: ', 'Имена и значения: '), outside(SOURCE, 'asyldin.kz'),
            tr(', Жамбыл облыстық орталық мешітінің порталы. Мәтін ықшамдалып, емлесі түзетілді.', ', портал центральной мечети Жамбылской области. Текст сокращён, перевод на русский наш.')),
          h('p', { class: 'muted' }, tr('Дыбысы: ', 'Озвучка: '), outside(RECORDINGS, 'Mohammed Sadiq, Eesa Inoon'), tr(' және Hakeem.gadi, Wikimedia Commons, ', ' и Hakeem.gadi, Wikimedia Commons, '), outside(LICENSE, 'CC BY-SA'), '.'))))),
    destroy: () => {
      halt();
      drop();
      off();
      audio.removeEventListener('play', drawButtons);
      audio.removeEventListener('pause', drawButtons);
      audio.removeEventListener('ended', ended);
      removeEventListener('keydown', keys);
    },
  };
}
