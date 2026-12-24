import { h, icon, iconButton, link, openSheet, segmented, toast, toggle } from '../dom.js';
import { getAyah, index, loadSurah, refExists, surahName } from '../data.js';
import { ayahs, tr } from '../i18n.js';
import { today } from '../prayer.js';
import { current, onChange, play, playPause } from '../player.js';
import { save, state } from '../store.js';
import { ayahActions } from './shared.js';

const arabicDigits = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);

function hifzButton(ref) {
  const wrap = h('span', { class: 'slot' });
  const draw = () => {
    const on = Boolean(state.hifz[ref]);
    wrap.replaceChildren(iconButton('layers', on ? tr('Жаттаудан алып тастау', 'Убрать из заучивания') : tr('Жаттауға қосу', 'Добавить в заучивание'), () => {
      const next = { ...state.hifz };
      if (on) delete next[ref];
      else next[ref] = { level: 0, due: today() };
      save({ hifz: next });
      toast(on ? tr('Жаттаудан алынды', 'Убрано из заучивания') : tr('Жаттауға қосылды', 'Добавлено в заучивание'));
      draw();
    }, { 'aria-pressed': String(on) }));
  };
  draw();
  return wrap;
}

function card(s, a, data) {
  const ayah = { s, a, ar: data.ar[a - 1], text: data[state.lang][a - 1] };
  return h('article', { class: 'ayah', id: `a${a}`, 'data-ayah': a },
    h('header', { class: 'actions' },
      h('span', { class: 'num' }, a),
      data.sajda.includes(a) && h('span', { class: 'tag' }, tr('Сәжде аяты', 'Аят саджды')),
      h('span', { class: 'action-group' }, hifzButton(`${s}:${a}`), ayahActions(ayah))),
    state.arabic && h('p', { class: 'arabic', lang: 'ar', dir: 'rtl' }, ayah.ar),
    state.translit && h('p', { class: 'translit' }, data.tr[a - 1]),
    state.translation && h('p', { class: 'translation' }, ayah.text));
}

function flow(data) {
  const block = (key, props, mark) => h('div', { class: 'flow' }, h('p', props, data[key].map((text, i) =>
    h('span', { 'data-ayah': i + 1 }, text, ' ', h('span', { class: 'mark' }, mark(i + 1)), ' '))));
  return h('div', { class: 'stack' },
    state.arabic && block('ar', { class: 'arabic', lang: 'ar', dir: 'rtl' }, (n) => `﴿${arabicDigits(n)}﴾`),
    state.translit && block('tr', { class: 'translit' }, (n) => `(${n})`),
    state.translation && block(state.lang, { class: 'translation' }, (n) => `(${n})`));
}

export const displaySettings = (changed) => () => {
  const body = h('div', { class: 'stack' });
  const set = (patch) => {
    save(patch);
    document.documentElement.dataset.size = state.size;
    changed();
    draw();
  };
  const draw = () => body.replaceChildren(
    h('h3', {}, tr('Оқу түрі', 'Вид чтения')),
    segmented(tr('Оқу түрі', 'Вид чтения'), [['ayah', tr('Аят бойынша', 'По аятам')], ['flow', tr('Үздіксіз', 'Сплошной')]], state.mode, (mode) => set({ mode })),
    h('h3', {}, tr('Мәтін өлшемі', 'Размер текста')),
    segmented(tr('Мәтін өлшемі', 'Размер текста'), [0, 1, 2, 3, 4].map((n) => [n, String(n + 1)]), state.size, (size) => set({ size })),
    h('div', { class: 'list' },
      toggle(tr('Арабша мәтін', 'Арабский текст'), state.arabic, (arabic) => set({ arabic })),
      toggle(tr('Транскрипция', 'Транскрипция'), state.translit, (translit) => set({ translit })),
      toggle(tr('Аударма', 'Перевод'), state.translation, (translation) => set({ translation }))),
    h('p', { class: 'muted' }, tr('Транскрипция шамамен берілген: араб дыбыстарын кирилл әріптері толық жеткізбейді. Дұрыс оқуды аудиодан тыңдаңыз.', 'Транскрипция приблизительная: кириллица не передаёт все арабские звуки. Правильное чтение слушайте в аудио.')));
  draw();
  return body;
};

export default async function reader({ params, refresh }) {
  const s = +params[0];
  const target = params[1] ? +params[1] : 1;
  if (!refExists(s, target)) return null;
  const [data, basmala] = await Promise.all([loadSurah(s), getAyah('1:1')]);
  const surah = index.surahs[s - 1];
  let position = target;
  let anchor = -1;

  const listen = h('button', { type: 'button', class: 'btn', click: () => (current().s === s ? playPause() : play(s, position)) });
  const drawListen = () => {
    const playing = current().s === s && current().playing;
    listen.replaceChildren(icon(playing ? 'pause' : 'play'), playing ? tr('Кідірту', 'Пауза') : tr('Тыңдау', 'Слушать'));
  };

  const jump = h('select', { class: 'field compact', 'aria-label': tr('Аятқа өту', 'Перейти к аяту'), change: (e) => scrollTo(+e.target.value, true) },
    surah.count > 1 && Array.from({ length: surah.count }, (_, i) => h('option', { value: i + 1 }, tr(`${i + 1}-аят`, `Аят ${i + 1}`))));

  const around = (n, label, name) => (n >= 1 && n <= 114 ? link(`#/quran/${n}`, { class: `btn quiet ${name}` }, h('small', {}, label), surahName(n)) : h('span', {}));

  const content = h('div', { class: 'reading' }, state.mode === 'flow' ? flow(data) : data.ar.map((_, i) => card(s, i + 1, data)));
  const node = h('div', { class: 'stack reader' },
    h('header', { class: 'reader-head' },
      h('div', { class: 'reader-title' },
        iconButton('back', tr('Сүрелер тізімі', 'Список сур'), () => {
          location.hash = '#/quran';
        }),
        h('h1', {}, `${s}. ${surah[state.lang]}`),
        iconButton('sliders', tr('Көрініс баптаулары', 'Настройки вида'), () => openSheet(tr('Көрініс', 'Вид'), tr('Жабу', 'Закрыть'), displaySettings(() => refresh(position))))),
      h('div', { class: 'reader-tools' }, listen, jump)),
    h('p', { class: 'surah-banner', lang: 'ar', dir: 'rtl' }, `سورة ${surah.ar}`),
    h('p', { class: 'muted center' }, `${surah.place === 'makkah' ? tr('Меккелік сүре', 'Мекканская сура') : tr('Мәдиналық сүре', 'Мединская сура')}, ${ayahs(surah.count)}`),
    s !== 1 && s !== 9 && h('div', { class: 'basmala' },
      h('p', { class: 'arabic', lang: 'ar', dir: 'rtl' }, basmala.ar),
      state.translation && h('p', { class: 'translation' }, basmala.text)),
    content,
    h('nav', { class: 'around', 'aria-label': tr('Көрші сүрелер', 'Соседние суры') },
      around(s - 1, tr('Алдыңғы', 'Предыдущая'), 'before'), around(s + 1, tr('Келесі', 'Следующая'), 'after')));

  const find = (a) => content.querySelector(`[data-ayah="${a}"]`);
  const remember = (a) => {
    position = a;
    jump.value = String(a);
    save({ last: { s, a } });
  };

  function scrollTo(a, smooth) {
    find(a)?.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'instant' });
    anchor = smooth ? -1 : scrollY;
    remember(a);
  }

  const visible = new Set();
  const observer = new IntersectionObserver((entries) => {
    for (const { target: el, isIntersecting } of entries) {
      if (isIntersecting) visible.add(+el.dataset.ayah);
      else visible.delete(+el.dataset.ayah);
    }
    if (visible.size && Math.abs(scrollY - anchor) > 8) remember(Math.min(...visible));
  }, { rootMargin: matchMedia('(min-width: 900px)').matches ? '-168px 0px -40% 0px' : '-140px 0px -40% 0px' });

  let lastPlayed = 0;
  const mark = (now) => {
    drawListen();
    content.querySelectorAll('.playing').forEach((el) => el.classList.remove('playing'));
    if (now.s !== s) return;
    content.querySelectorAll(`[data-ayah="${now.a}"]`).forEach((el) => el.classList.add('playing'));
    if (now.a !== lastPlayed && lastPlayed) find(now.a)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    lastPlayed = now.a;
  };
  const off = onChange(mark);
  mark(current());

  return {
    node,
    title: surah[state.lang],
    mounted: () => {
      if (target > 1) scrollTo(target, false);
      else remember(1);
      const seen = new Set();
      content.querySelectorAll('[data-ayah]').forEach((el) => {
        if (seen.has(el.dataset.ayah)) return;
        seen.add(el.dataset.ayah);
        observer.observe(el);
      });
    },
    destroy: () => {
      off();
      observer.disconnect();
    },
  };
}
