import { h, icon, segmented, svg } from '../dom.js';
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

export default async function tasbih() {
  const title = tr('Тәсбих', 'Тасбих');
  const body = h('div', { class: 'stack center' });
  const set = (patch) => save({ tasbih: { ...state.tasbih, ...patch } });

  const tap = () => {
    const t = state.tasbih;
    const count = t.count + 1;
    const complete = t.target > 0 && count >= t.target;
    if (complete && t.series && t.phrase < 2) set({ phrase: t.phrase + 1, count: 0, total: t.total + 1 });
    else if (complete && t.series) set({ phrase: 0, count: 0, total: t.total + 1, series: false });
    else set({ count: t.target > 0 && t.count >= t.target ? 1 : count, total: t.total + 1 });
    navigator.vibrate?.(complete ? [60, 50, 60] : 12);
    update(complete);
  };

  const arabic = h('p', { class: 'arabic', lang: 'ar', dir: 'rtl' });
  const name = h('strong', {});
  const meaning = h('p', { class: 'muted' });
  const number = h('span', { class: 'bead-number' });
  const goal = h('span', { class: 'bead-goal' });
  const total = h('p', { class: 'muted' });
  const ring = svg('circle', { cx: 140, cy: 140, r: 130, class: 'ring', 'stroke-dasharray': CIRCLE });
  const button = h('button', { type: 'button', class: 'bead', 'aria-label': tr('Санау', 'Считать'), click: tap },
    svg('svg', { viewBox: '0 0 280 280', 'aria-hidden': 'true' }, svg('circle', { cx: 140, cy: 140, r: 130, class: 'ring-track' }), ring),
    h('span', { class: 'bead-text' }, number, goal));
  const chips = h('div', { class: 'chips' });
  const targets = h('div', {});
  const series = h('button', { type: 'button', class: 'btn', click: () => {
    set({ series: true, phrase: 0, count: 0, target: 33 });
    draw();
  } }, tr('Намаздан кейінгі тәсбих: 33 + 33 + 33', 'Тасбих после намаза: 33 + 33 + 33'));

  function update(complete) {
    const t = state.tasbih;
    const phrase = PHRASES[t.phrase];
    arabic.textContent = phrase[0];
    name.textContent = tr(phrase[1], phrase[2]);
    meaning.textContent = tr(phrase[3], phrase[4]);
    number.textContent = t.count;
    goal.textContent = t.target ? `/ ${t.target}` : '';
    total.textContent = tr(`Барлығы: ${t.total}`, `Всего: ${t.total}`);
    ring.style.strokeDashoffset = CIRCLE * (1 - (t.target ? Math.min(1, t.count / t.target) : 0));
    button.animate([{ scale: 0.96 }, { scale: complete ? 1.05 : 1.01 }, { scale: 1 }], { duration: complete ? 420 : 180, easing: 'cubic-bezier(.2,1.4,.4,1)' });
    [...chips.children].forEach((chip, i) => chip.setAttribute('aria-pressed', String(i === t.phrase)));
    series.hidden = t.series;
  }

  function draw() {
    chips.replaceChildren(...PHRASES.map((p, i) => h('button', { type: 'button', class: 'chip', click: () => {
      set({ phrase: i, count: 0, series: false });
      update();
    } }, tr(p[1], p[2]))));
    targets.replaceChildren(segmented(tr('Мақсат', 'Цель'), [[33, '33'], [99, '99'], [100, '100'], [0, '∞']], state.tasbih.target, (target) => {
      set({ target, count: 0, series: false });
      draw();
    }));
    update();
  }

  const keys = (e) => {
    if (e.code !== 'Space' || e.target.closest('button, input, a')) return;
    e.preventDefault();
    tap();
  };
  addEventListener('keydown', keys);
  body.append(
    h('header', { class: 'page-head' }, h('h1', {}, title)), chips,
    h('div', { class: 'phrase' }, arabic, name, meaning), button, targets, total,
    h('div', { class: 'buttons' }, series, h('button', { type: 'button', class: 'btn quiet', click: () => {
      set({ count: 0, series: false });
      update();
    } }, icon('reset'), tr('Қайта бастау', 'Сбросить'))),
    h('p', { class: 'muted' }, tr('Парыз намаздан кейін 33 реттен айтылады: Муслим, 597.', 'По 33 раза после обязательного намаза: Муслим, 597.')));
  draw();
  return { title, node: body, destroy: () => removeEventListener('keydown', keys) };
}
