import { autoHide, desktop, focusSwitch, keepAwake } from '../chrome.js';
import { h, icon, iconButton, link, openSheet, segmented, toggle } from '../dom.js';
import { getAyah, index, loadSurah, pageOf, refExists, surahName } from '../data.js';
import { ayahs, tr } from '../i18n.js';
import { current, onChange, play, playPause } from '../player.js';
import { printButton, setText } from '../print.js';
import { matchSurahs } from '../search.js';
import { save, state } from '../store.js';
import { copyAyah, flipBookmark, openAyah, openJump } from './shared.js';

export const arabicDigits = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);

function card(a, data) {
  return h('article', { class: 'ayah', 'data-ayah': a },
    h('header', { class: 'actions' },
      h('span', { class: 'num' }, a),
      data.sajda.includes(a) && h('span', { class: 'tag' }, tr('Сәжде аяты', 'Аят саджды')),
      h('span', { class: 'badges' }, icon('bookmark-on'), icon('layers')),
      desktop.matches && h('span', { class: 'hover-actions' },
        iconButton('play', tr('Осы жерден тыңдау', 'Слушать отсюда'), null, { 'data-act': 'play' }),
        iconButton('bookmark', tr('Бетбелгі', 'В закладки'), null, { 'data-act': 'mark' }),
        iconButton('copy', tr('Көшіру', 'Скопировать'), null, { 'data-act': 'copy' })),
      iconButton('more', tr(`${a}-аят әрекеттері`, `Действия с аятом ${a}`), null)),
    state.arabic && h('p', { class: 'arabic', lang: 'ar', dir: 'rtl' }, data.ar[a - 1]),
    state.translit && h('p', { class: 'translit' }, data.tr[a - 1]),
    state.translation && h('p', { class: 'translation' }, data[state.lang][a - 1]));
}

function flow(data) {
  const block = (key, props, mark) => h('div', { class: 'flow' }, h('p', props, data[key].map((text, i) =>
    h('span', { 'data-ayah': i + 1 }, text, ' ', h('span', { class: 'mark' }, mark(i + 1)), ' '))));
  return h('div', { class: 'stack' },
    state.arabic && block('ar', { class: 'arabic', lang: 'ar', dir: 'rtl' }, (n) => `﴿${arabicDigits(n)}﴾`),
    state.translit && block('tr', { class: 'translit' }, (n) => `(${n})`),
    state.translation && block(state.lang, { class: 'translation' }, (n) => `(${n})`));
}

export const displaySettings = (changed, printable = false) => () => {
  const body = h('div', { class: 'stack' });
  const set = (patch) => {
    save(patch);
    document.documentElement.dataset.size = state.size;
    draw();
    changed();
  };
  const draw = () => body.replaceChildren(
    h('h3', {}, tr('Оқу режимі', 'Вид чтения')),
    segmented(tr('Оқу режимі', 'Вид чтения'), [['ayah', tr('Аят', 'Аяты')], ['flow', tr('Тұтас', 'Сплошной')], ['page', tr('Мұсхаф', 'Мусхаф')]], state.mode, (mode) => set({ mode })),
    h('h3', {}, tr('Мәтін өлшемі', 'Размер текста')),
    segmented(tr('Мәтін өлшемі', 'Размер текста'), [0, 1, 2, 3, 4].map((n) => [n, String(n + 1)]), state.size, (size) => set({ size })),
    h('div', { class: 'list' },
      toggle(tr('Арабша мәтін', 'Арабский текст'), state.arabic, (arabic) => set({ arabic })),
      toggle(tr('Оқылуы', 'Транскрипция'), state.translit, (translit) => set({ translit })),
      toggle(tr('Аударма', 'Перевод'), state.translation, (translation) => set({ translation }))),
    h('p', { class: 'muted' }, tr('Оқылуы шамамен берілген: кирилл әріптері араб дыбыстарын толық жеткізбейді. Дұрыс оқылуын аудиодан тыңдаңыз.', 'Транскрипция приблизительная: кириллица не передаёт все арабские звуки. Правильное чтение слушайте в аудио.')),
    ...(printable ? [printButton()] : []));
  draw();
  return body;
};

let paneTop = null;

function surahPane(s) {
  const list = h('nav', { class: 'pane-list', 'aria-label': tr('Сүрелер', 'Суры') });
  const draw = (query) => list.replaceChildren(...(query ? matchSurahs(query) : index.surahs.map((surah, i) => [surah, i])).map(([surah, i]) =>
    link(`#/quran/${i + 1}`, { class: 'pane-link', 'aria-current': i + 1 === s && 'page' }, h('span', { class: 'pane-number' }, i + 1), h('span', { class: 'grow' }, surah[state.lang]), h('span', { class: 'muted' }, surah.count))));
  const input = h('input', { type: 'search', class: 'field', maxlength: 40, autocomplete: 'off', placeholder: tr('Сүрені табу', 'Найти суру'), 'aria-label': tr('Сүрені табу', 'Найти суру'), input: () => draw(input.value.trim()) });
  draw('');
  list.addEventListener('scroll', () => {
    paneTop = list.scrollTop;
  }, { passive: true });
  return {
    node: h('aside', { class: 'surah-pane' }, h('div', { class: 'search' }, icon('search'), input), list),
    mounted() {
      if (paneTop !== null) list.scrollTop = paneTop;
      const active = list.querySelector('[aria-current]');
      const top = active.offsetTop - list.offsetTop;
      if (top < list.scrollTop || top > list.scrollTop + list.clientHeight - 48) list.scrollTop = top - list.clientHeight / 2;
    },
  };
}

export default async function reader({ params, refresh }) {
  const s = +params[0];
  const target = params[1] ? +params[1] : 1;
  if (!refExists(s, target)) return null;
  const [data, basmala] = await Promise.all([loadSurah(s), getAyah('1:1')]);
  const surah = index.surahs[s - 1];
  const pane = desktop.matches && surahPane(s);
  const kind = `${surah.place === 'makkah' ? tr('Меккелік сүре', 'Мекканская сура') : tr('Мәдиналық сүре', 'Мединская сура')}, ${ayahs(surah.count)}`;
  const drop = setText({
    name: tr(`${surah[state.lang]} сүресі`, `Сура ${surah[state.lang]}`),
    title: `${s}. ${surah[state.lang]}`, lines: [kind], side: surah.ar,
    opening: s !== 1 && s !== 9 && { ar: basmala.ar, text: state.translation && basmala.text },
    items: data.ar.map((ar, i) => ({ mark: i + 1, ar: (state.arabic || !(state.translit || state.translation)) && ar, translit: state.translit && data.tr[i], text: state.translation && data[state.lang][i] })),
    notes: state.translation && tr('Аударма: Халифа Алтай', 'Перевод: Эльмир Кулиев'),
  });
  let position = target;
  let anchor = -1;
  let aligning = 0;

  const viewChanged = () => {
    if (state.mode === 'page') location.hash = `#/page/${pageOf(s, position)}`;
    else refresh(position);
  };
  const focus = focusSwitch(() => scrollTo(position));
  const listen = h('span', { class: 'slot' });
  const place = h('span', { class: 'muted' });
  const progress = h('span', { class: 'read-progress', 'aria-hidden': 'true' });
  const head = h('header', { class: 'reader-head' },
    iconButton('back', tr('Сүрелер тізімі', 'Список сур'), () => {
      location.hash = '#/quran';
    }),
    h('button', { type: 'button', class: 'reader-title', 'aria-label': tr(`${surah[state.lang]}. Аятқа өту`, `${surah[state.lang]}. Перейти к аяту`), click: () => openJump(s, (a) => scrollTo(a)) },
      h('strong', {}, `${s}. ${surah[state.lang]}`), place),
    listen, focus.slot,
    iconButton('sliders', tr('Оқу баптаулары', 'Настройки чтения'), () => openSheet(tr('Оқу баптаулары', 'Настройки чтения'), tr('Жабу', 'Закрыть'), displaySettings(viewChanged, true), { className: 'drawer' })),
    progress);

  const around = (n, label, name) => (n >= 1 && n <= 114 ? link(`#/quran/${n}`, { class: `btn quiet ${name}` }, h('small', {}, label), surahName(n)) : h('span', {}));

  const content = h('div', { class: 'reading' }, state.mode === 'flow' ? flow(data) : data.ar.map((_, i) => card(i + 1, data)));
  const text = h('div', { class: 'stack reader' }, head,
    h('div', { class: 'surah-banner' },
      h('p', { lang: 'ar', dir: 'rtl' }, `سورة ${surah.ar}`),
      h('h1', {}, surah[state.lang]),
      h('p', { class: 'muted' }, kind)),
    s !== 1 && s !== 9 && h('div', { class: 'basmala' },
      h('p', { class: 'arabic', lang: 'ar', dir: 'rtl' }, basmala.ar),
      state.translation && h('p', { class: 'translation' }, basmala.text)),
    content,
    h('nav', { class: 'around', 'aria-label': tr('Көрші сүрелер', 'Соседние суры') },
      around(s - 1, tr('Алдыңғы', 'Предыдущая'), 'before'), around(s + 1, tr('Келесі', 'Следующая'), 'after')));
  const node = pane ? h('div', { class: 'reader-layout' }, pane.node, text) : text;

  const find = (a) => content.querySelector(`[data-ayah="${a}"]`);
  const remember = (a) => {
    position = a;
    place.textContent = tr(`${a}-аят, ${pageOf(s, a)}-бет`, `аят ${a}, стр. ${pageOf(s, a)}`);
    progress.style.transform = `scaleX(${a / surah.count})`;
    if (state.last?.s !== s || state.last?.a !== a) save({ last: { s, a } });
  };
  const badges = () => content.querySelectorAll('.ayah').forEach((el) => {
    el.classList.toggle('saved', state.bookmarks.includes(`${s}:${el.dataset.ayah}`));
    el.classList.toggle('learning', Boolean(state.hifz[`${s}:${el.dataset.ayah}`]));
  });

  function scrollTo(a) {
    const el = find(a);
    aligning = 6;
    const align = () => {
      if (!el?.isConnected) {
        aligning = 0;
        return;
      }
      el.scrollIntoView({ block: 'start', behavior: 'instant' });
      anchor = scrollY;
      aligning -= 1;
      if (aligning) requestAnimationFrame(align);
      else remember(a);
    };
    align();
    remember(a);
  }

  content.addEventListener('click', (e) => {
    const el = e.target.closest('[data-ayah]');
    if (!el || String(getSelection())) return;
    const a = +el.dataset.ayah;
    const ayah = { s, a, ar: data.ar[a - 1], text: data[state.lang][a - 1] };
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'play') play(s, a);
    else if (act === 'copy') copyAyah(ayah);
    else if (act === 'mark') {
      flipBookmark(`${s}:${a}`);
      badges();
    } else if (!pane || state.mode === 'flow' || e.target.closest('button')) openAyah(ayah, { changed: badges, event: e });
  });

  const visible = new Set();
  const observer = new IntersectionObserver((entries) => {
    for (const { target: el, isIntersecting } of entries) {
      if (isIntersecting) visible.add(+el.dataset.ayah);
      else visible.delete(+el.dataset.ayah);
    }
    if (!aligning && visible.size && Math.abs(scrollY - anchor) > 8) remember(Math.min(...visible));
  }, { rootMargin: '-86px 0px -40% 0px' });

  let lastPlayed = 0;
  const mark = (now) => {
    const here = now.s === s;
    listen.replaceChildren(iconButton(here && now.playing ? 'pause' : 'play', here && now.playing ? tr('Кідірту', 'Пауза') : tr('Тыңдау', 'Слушать'), () => (current().s === s ? playPause() : play(s, position)), { class: 'icon-btn primary' }));
    content.querySelectorAll('.playing').forEach((el) => el.classList.remove('playing'));
    if (!here) return;
    content.querySelectorAll(`[data-ayah="${now.a}"]`).forEach((el) => el.classList.add('playing'));
    if (now.a !== lastPlayed && lastPlayed) find(now.a)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    lastPlayed = now.a;
  };
  const off = onChange(mark);
  mark(current());
  badges();
  const cleanup = [];

  return {
    node,
    title: surah[state.lang],
    mounted: () => {
      if (pane) pane.mounted();
      if (target > 1) scrollTo(target);
      else remember(1);
      cleanup.push(autoHide(), keepAwake());
      const seen = new Set();
      content.querySelectorAll('[data-ayah]').forEach((el) => {
        if (seen.has(el.dataset.ayah)) return;
        seen.add(el.dataset.ayah);
        observer.observe(el);
      });
    },
    destroy: () => {
      off();
      focus.stop();
      drop();
      observer.disconnect();
      cleanup.forEach((stop) => stop());
    },
  };
}
