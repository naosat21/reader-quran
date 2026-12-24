import { desktop, focusSwitch, isFocused, keepAwake, showChrome } from '../chrome.js';
import { h, icon, iconButton, openSheet, toast } from '../dom.js';
import { getAyah, index, loadSurah, pageOf, surahName } from '../data.js';
import { tr } from '../i18n.js';
import { current, onChange, play, playPause } from '../player.js';
import { setLeaf } from '../print.js';
import { save, state } from '../store.js';
import { arabicDigits, displaySettings } from './reader.js';
import { openAyah } from './shared.js';

const PAGES = 604;
const HOLD = 420;
const KEEP = 3;

function rangesOf(page) {
  const [s, a] = index.pages[page - 1];
  const [endS, endA] = index.pages[page] || [115, 1];
  const ranges = [];
  for (let n = s; n <= Math.min(114, endS); n++) {
    const from = n === s ? a : 1;
    const to = n === endS ? endA - 1 : index.surahs[n - 1].count;
    if (to >= from) ranges.push({ s: n, from, to });
  }
  return ranges;
}

const heading = (s, basmala) => h('div', { class: 'leaf-surah' },
  h('div', { class: 'leaf-title' }, h('strong', {}, `سورة ${index.surahs[s - 1].ar}`)),
  s !== 1 && s !== 9 && h('span', {}, basmala));

async function buildPage(page) {
  const ranges = rangesOf(page);
  const [surahs, basmala] = await Promise.all([Promise.all(ranges.map((r) => loadSurah(r.s))), getAyah('1:1')]);
  const juz = surahs[0].juz[ranges[0].from - 1];
  return [
    h('header', { class: 'leaf-head', dir: 'ltr' }, h('span', {}, surahName(ranges[0].s)), h('span', {}, tr(`${juz}-пара`, `Джуз ${juz}`))),
    h('div', { class: 'leaf-text', lang: 'ar', dir: 'rtl' }, h('div', { class: 'leaf-inner' }, ranges.map((r, i) => [
      r.from === 1 && heading(r.s, basmala.ar),
      h('p', {}, surahs[i].ar.slice(r.from - 1, r.to).map((text, j) =>
        h('span', { 'data-ref': `${r.s}:${r.from + j}` }, text, ' ', h('span', { class: 'mark' }, `﴿${arabicDigits(r.from + j)}﴾`), ' '))),
    ]))),
    h('footer', { class: 'leaf-foot', dir: 'ltr' }, page),
  ];
}

function fit(leaf) {
  const box = leaf.querySelector('.leaf-text');
  if (!box) return;
  const inner = box.firstElementChild;
  let low = 15;
  let high = 46;
  while (high - low > 0.4) {
    const size = (low + high) / 2;
    box.style.fontSize = `${size}px`;
    if (inner.offsetHeight <= box.clientHeight) low = size;
    else high = size;
  }
  box.style.fontSize = `${low}px`;
}

export default async function mushaf({ params }) {
  const first = Number(params[0]);
  if (!Number.isInteger(first) || first < 1 || first > PAGES) return null;
  await document.fonts.load('24px "Amiri Quran"', 'بسم');
  let page = first;
  let frame = 0;
  let alive = true;
  let drop = () => {};

  const leaves = Array.from({ length: PAGES }, (_, i) => h('section', { class: 'leaf', 'aria-label': tr(`${i + 1}-бет`, `Страница ${i + 1}`) }));
  const pager = h('div', { class: 'pager', dir: 'rtl', tabindex: 0, 'aria-label': tr('Мұсхаф беттері', 'Страницы мусхафа') }, leaves);
  const focus = focusSwitch();
  const title = h('strong', {});
  const subtitle = h('span', { class: 'muted' });
  const listen = h('span', { class: 'slot' });
  const slider = h('input', { type: 'range', class: 'slider', dir: 'rtl', min: 1, max: PAGES, 'aria-label': tr('Бет нөмірі', 'Номер страницы'), input: () => {
    label.textContent = tr(`${slider.value}-бет`, `Стр. ${slider.value}`);
  }, change: () => turnTo(+slider.value) });
  const label = h('output', {});

  const perView = () => Math.max(1, Math.round(pager.clientWidth / (leaves[0].offsetWidth || pager.clientWidth)));
  const start = () => index.pages[page - 1];

  const highlight = () => {
    const now = current();
    pager.querySelectorAll('.playing').forEach((el) => el.classList.remove('playing'));
    if (now.s) pager.querySelectorAll(`[data-ref="${now.s}:${now.a}"]`).forEach((el) => el.classList.add('playing'));
  };

  const printLeaf = () => {
    const leaf = leaves[page - 1];
    const text = leaf.querySelector('.leaf-inner');
    if (!text) return;
    drop();
    drop = setLeaf({ name: tr(`Мұсхаф, ${page}-бет`, `Мусхаф, страница ${page}`), page, head: [...leaf.querySelector('.leaf-head').cloneNode(true).childNodes], body: [...text.cloneNode(true).childNodes] });
  };

  const fill = async (n) => {
    const leaf = leaves[n - 1];
    if (!leaf || leaf.dataset.ready) return;
    leaf.dataset.ready = 'loading';
    try {
      const parts = await buildPage(n);
      if (!alive || Math.abs(n - page) > KEEP) {
        delete leaf.dataset.ready;
        return;
      }
      leaf.replaceChildren(...parts);
      if (n === page) printLeaf();
      fit(leaf);
      leaf.dataset.ready = 'done';
      highlight();
    } catch {
      delete leaf.dataset.ready;
      leaf.replaceChildren(h('button', { type: 'button', class: 'btn quiet', click: () => fill(n) }, tr('Бет жүктелмеді. Қайталау', 'Страница не загрузилась. Повторить')));
    }
  };

  const show = () => {
    const [s, a] = start();
    title.textContent = surahName(s);
    subtitle.textContent = tr(`${page}-бет`, `стр. ${page}`);
    slider.value = String(page);
    label.textContent = tr(`${page}-бет`, `Стр. ${page}`);
    save({ last: { s, a } });
    history.replaceState(history.state, '', `#/page/${page}`);
    leaves.forEach((leaf, i) => {
      if (leaf.dataset.ready === 'done' && Math.abs(i + 1 - page) > KEEP) {
        leaf.replaceChildren();
        delete leaf.dataset.ready;
      }
    });
    printLeaf();
    [0, 1, -1, 2].forEach((d) => fill(page + d));
  };

  const jumpTo = (n, behavior) => {
    const size = perView();
    const aligned = n - ((n - 1) % size);
    pager.scrollTo({ left: -(aligned - 1) * leaves[0].offsetWidth, behavior });
    return aligned;
  };
  function turnTo(n, behavior = 'instant') {
    const goal = Math.min(PAGES, Math.max(1, n));
    if (behavior === 'instant') {
      page = jumpTo(goal, behavior);
      show();
    } else jumpTo(goal, behavior);
  }

  pager.addEventListener('scroll', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const size = perView();
      const raw = Math.round(Math.abs(pager.scrollLeft) / leaves[0].offsetWidth) + 1;
      const next = Math.min(PAGES, raw - ((raw - 1) % size));
      if (next === page) return;
      page = next;
      show();
      showChrome(false);
    });
  }, { passive: true });

  const turnByKey = (e) => {
    if (document.querySelector('dialog[open]') || e.target.closest('input')) return;
    const step = { ArrowLeft: 1, PageDown: 1, ArrowRight: -1, PageUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    turnTo(page + step * perView(), 'smooth');
  };
  addEventListener('keydown', turnByKey);

  let timer;
  let held = false;
  let origin = null;
  const openAt = async (event) => {
    const ref = event.target.closest('[data-ref]')?.dataset.ref;
    if (ref) openAyah(await getAyah(ref), { page: true, event });
  };
  pager.addEventListener('pointerdown', (e) => {
    held = false;
    origin = [e.clientX, e.clientY];
    clearTimeout(timer);
    timer = setTimeout(() => {
      held = true;
      navigator.vibrate?.(15);
      openAt(e);
    }, HOLD);
  });
  const cancel = () => clearTimeout(timer);
  pager.addEventListener('pointermove', (e) => {
    if (origin && Math.hypot(e.clientX - origin[0], e.clientY - origin[1]) > 10) cancel();
  });
  ['pointerup', 'pointercancel', 'scroll'].forEach((name) => pager.addEventListener(name, cancel, { passive: true }));
  pager.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    cancel();
    if (!held && e.pointerType === 'mouse') openAt(e);
  });
  pager.addEventListener('click', (e) => {
    if (held || e.target.closest('button')) return;
    if (desktop.matches && e.target.closest('[data-ref]') && !String(getSelection())) openAt(e);
    else if (desktop.matches && !isFocused()) return;
    else showChrome(document.body.classList.contains('chrome-hidden'));
  });

  const viewChanged = () => {
    if (state.mode !== 'page') location.hash = `#/quran/${start().join('/')}`;
  };
  const node = h('div', { class: 'mushaf' },
    h('header', { class: 'mushaf-head glass' },
      iconButton('back', tr('Сүрелер тізімі', 'Список сур'), () => {
        location.hash = '#/quran';
      }),
      h('div', { class: 'reader-title' }, title, subtitle), listen, focus.slot,
      iconButton('sliders', tr('Оқу баптаулары', 'Настройки чтения'), () => openSheet(tr('Оқу баптаулары', 'Настройки чтения'), tr('Жабу', 'Закрыть'), displaySettings(viewChanged, true), { className: 'drawer' }))),
    pager,
    iconButton('chevron', tr('Келесі бет', 'Следующая страница'), () => turnTo(page + perView(), 'smooth'), { class: 'icon-btn glass leaf-turn next' }),
    iconButton('chevron', tr('Алдыңғы бет', 'Предыдущая страница'), () => turnTo(page - perView(), 'smooth'), { class: 'icon-btn glass leaf-turn' }),
    h('div', { class: 'mushaf-foot glass' }, icon('page'), slider, label));

  let hadPlayer = null;
  const refit = () => leaves.forEach((leaf) => leaf.dataset.ready === 'done' && fit(leaf));
  const off = onChange((now) => {
    drawListen(now);
    highlight();
    if (hadPlayer !== Boolean(now.s)) {
      hadPlayer = Boolean(now.s);
      refit();
    }
    if (!now.playing) return;
    const wanted = pageOf(now.s, now.a);
    if (wanted < page || wanted >= page + perView()) turnTo(wanted, Math.abs(wanted - page) > 2 ? 'instant' : 'smooth');
  });
  function drawListen(now) {
    listen.replaceChildren(iconButton(now.playing ? 'pause' : 'play', now.playing ? tr('Кідірту', 'Пауза') : tr('Тыңдау', 'Слушать'), () => (current().s ? playPause() : play(...start())), { class: 'icon-btn primary' }));
  }
  drawListen(current());

  const resizer = new ResizeObserver(() => {
    jumpTo(page, 'instant');
    refit();
  });
  const cleanup = [];
  return {
    node,
    title: tr('Мұсхаф', 'Мусхаф'),
    mounted: () => {
      document.body.classList.add('mushaf-open');
      cleanup.push(keepAwake());
      turnTo(first);
      resizer.observe(pager);
      const hide = setTimeout(() => showChrome(false), 3500);
      cleanup.push(() => clearTimeout(hide));
      if (!desktop.matches && !sessionStorage.getItem('mushaf-hint')) {
        sessionStorage.setItem('mushaf-hint', '1');
        toast(tr('Парақтау үшін оңға сырғытыңыз. Аудармасын көру үшін аятты басып тұрыңыз.', 'Листайте вправо. Удерживайте аят, чтобы увидеть перевод.'));
      }
    },
    destroy: () => {
      alive = false;
      drop();
      focus.stop();
      off();
      removeEventListener('keydown', turnByKey);
      resizer.disconnect();
      clearTimeout(timer);
      cleanup.forEach((stop) => stop());
      document.body.classList.remove('mushaf-open');
      showChrome(true);
    },
  };
}
