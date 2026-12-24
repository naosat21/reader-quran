import { h, icon, segmented, svg, toast } from '../dom.js';
import { tr } from '../i18n.js';
import { save, state } from '../store.js';

const PHRASES = [
  ['سُبْحَانَ اللَّهِ', 'Субханаллаһ', 'Субханаллах', 'Алла барлық кемшіліктен пәк', 'Аллах пречист от всякого недостатка'],
  ['الْحَمْدُ لِلَّهِ', 'Әлхамдулилләһ', 'Альхамдулиллях', 'Барлық мақтау Аллаға тән', 'Хвала Аллаху'],
  ['اللَّهُ أَكْبَرُ', 'Аллаһу әкбар', 'Аллаху акбар', 'Алла ең ұлы', 'Аллах превелик'],
  ['لَا إِلَٰهَ إِلَّا اللَّهُ', 'Лә иләһә иллаллаһ', 'Ля иляха илляллах', 'Алладан басқа тәңір жоқ', 'Нет божества, кроме Аллаха'],
  ['أَسْتَغْفِرُ اللَّهَ', 'Әстағфируллаһ', 'Астагфируллах', 'Алладан кешірім сұраймын', 'Прошу прощения у Аллаха'],
];
export const phraseName = (i) => tr(PHRASES[i][1], PHRASES[i][2]);
const CIRCLE = 2 * Math.PI * 130;

const SERIES = 3;

export default async function tasbih() {
  const title = tr('Тәсбих', 'Тасбих');
  const set = (patch) => save({ tasbih: { ...state.tasbih, ...patch } });

  const tap = () => {
    const t = state.tasbih;
    const count = t.count + 1;
    const complete = t.target > 0 && count >= t.target;
    if (complete && t.series && t.phrase < SERIES - 1) set({ phrase: t.phrase + 1, count: 0, total: t.total + 1 });
    else if (complete && t.series) {
      set({ phrase: 0, count: 0, total: t.total + 1, series: false });
      toast(tr('Намаздан кейінгі тәсбих аяқталды. Қабыл болсын!', 'Тасбих после намаза завершён. Пусть Аллах примет!'));
    } else set({ count: t.target > 0 && t.count >= t.target ? 1 : count, total: t.total + 1 });
    navigator.vibrate?.(complete ? [60, 50, 60] : 12);
    update(true, complete);
  };
  const undo = () => {
    const t = state.tasbih;
    if (!t.count) return;
    set({ count: t.count - 1, total: Math.max(0, t.total - 1) });
    update();
  };
  const restart = () => {
    set({ count: 0, series: false });
    update();
  };

  const arabic = h('p', { class: 'arabic', lang: 'ar', dir: 'rtl' });
  const name = h('strong', {});
  const meaning = h('p', {});
  const number = h('span', { class: 'bead-number' });
  const goal = h('span', { class: 'bead-goal' });
  const total = h('span', { class: 'counter-total' });
  const ring = svg('circle', { cx: 140, cy: 140, r: 130, class: 'ring', 'stroke-dasharray': CIRCLE });
  const button = h('button', { type: 'button', class: 'bead', 'aria-label': tr('Санау', 'Считать') },
    svg('svg', { viewBox: '0 0 280 280', 'aria-hidden': 'true' }, svg('circle', { cx: 140, cy: 140, r: 130, class: 'ring-track' }), ring),
    h('span', { class: 'bead-text' }, number, goal));
  const tool = (glyph, label, click) => h('button', { type: 'button', class: 'counter-tool', click }, icon(glyph), h('span', {}, label));
  const undoButton = tool('back', tr('Артқа', 'Назад'), undo);
  const counter = h('section', { class: 'hero counter', 'data-sky': 'day', click: (e) => {
    if (!e.target.closest('.counter-tools')) tap();
  } },
  h('div', { class: 'phrase' }, arabic, name, meaning), button,
  h('p', { class: 'counter-hint' }, tr('Санау үшін карточканың кез келген жерін басыңыз', 'Нажимайте в любом месте карточки'), h('span', { class: 'keys' }, tr(' немесе ', ' или '), h('kbd', {}, tr('Бос орын', 'Пробел')))),
  h('div', { class: 'counter-tools' }, undoButton, total, tool('reset', tr('Тазалау', 'Сбросить'), restart)));

  const phrases = h('div', { class: 'phrases', role: 'group', 'aria-label': tr('Зікірлер', 'Зикры') }, PHRASES.map((p, i) => h('button', { type: 'button', class: 'phrase-item', click: () => {
    set({ phrase: i, count: 0, series: false });
    update();
  } }, h('span', { class: 'row-text' }, h('strong', {}, tr(p[1], p[2])), h('small', {}, tr(p[3], p[4]))), h('span', { class: 'surah-ar', lang: 'ar', dir: 'rtl' }, p[0]))));
  const targets = h('div', {});
  const steps = h('ol', { class: 'steps' }, PHRASES.slice(0, SERIES).map((p) => h('li', {}, h('span', { class: 'step-bar' }, h('span', {})), h('strong', {}, tr(p[1], p[2])), h('small', {}))));
  const series = h('button', { type: 'button', class: 'btn', click: () => {
    set({ series: true, phrase: 0, count: 0, target: 33 });
    update();
  } });

  const drawTargets = () => targets.replaceChildren(segmented(tr('Мақсат', 'Цель'), [[33, '33'], [99, '99'], [100, '100'], [0, '∞']], state.tasbih.target, (target) => {
    set({ target, count: 0, series: false });
    update();
  }));

  function update(moved, complete) {
    const t = state.tasbih;
    const phrase = PHRASES[t.phrase];
    arabic.textContent = phrase[0];
    name.textContent = tr(phrase[1], phrase[2]);
    meaning.textContent = tr(phrase[3], phrase[4]);
    number.textContent = t.count;
    goal.textContent = t.target ? `/ ${t.target}` : '';
    total.textContent = tr(`Барлығы: ${t.total}`, `Всего: ${t.total}`);
    undoButton.disabled = !t.count;
    ring.style.strokeDashoffset = CIRCLE * (1 - (t.target ? Math.min(1, t.count / t.target) : 0));
    ring.classList.toggle('empty', !t.count || !t.target);
    if (moved) button.animate([{ scale: 0.97 }, { scale: complete ? 1.04 : 1.01 }, { scale: 1 }], { duration: complete ? 420 : 180, easing: 'cubic-bezier(.2,1.4,.4,1)' });
    [...phrases.children].forEach((item, i) => item.setAttribute('aria-pressed', String(i === t.phrase)));
    [...steps.children].forEach((step, i) => {
      const done = !t.series || i > t.phrase ? 0 : i < t.phrase ? 33 : t.count;
      step.querySelector('.step-bar span').style.width = `${(done / 33) * 100}%`;
      step.querySelector('small').textContent = `${done} / 33`;
    });
    series.textContent = t.series ? tr('Басынан бастау', 'Начать сначала') : tr('Бастау', 'Начать');
    drawTargets();
  }

  const keys = (e) => {
    if (e.code !== 'Space' || e.repeat || document.querySelector('dialog[open]') || e.target.closest('button, input, a')) return;
    e.preventDefault();
    tap();
  };
  addEventListener('keydown', keys);
  update();
  return {
    title,
    node: h('div', { class: 'stack' }, h('header', { class: 'page-head' }, h('h1', {}, title)),
      h('div', { class: 'two tasbih' }, counter, h('div', { class: 'stack tasbih-side' }, phrases,
        h('section', { class: 'card stack' }, h('h2', {}, tr('Мақсат', 'Цель')), targets),
        h('section', { class: 'card stack' }, h('h2', {}, tr('Намаздан кейінгі тәсбих', 'Тасбих после намаза')), steps, series,
          h('p', { class: 'muted' }, tr('Парыз намаздан кейін 33 реттен айтылады: Муслим, 597.', 'По 33 раза после обязательного намаза: Муслим, 597.')))))),
    destroy: () => removeEventListener('keydown', keys),
  };
}
