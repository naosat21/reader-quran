import { h, icon, panelTool, ringDial, segmented, toast } from '../dom.js';
import { loadPrayers } from '../data.js';
import { tr } from '../i18n.js';
import { dayTimes, nowAt, today } from '../prayer.js';
import { printButton, setText } from '../print.js';
import { save, state } from '../store.js';
import { minutesOf } from '../time.js';

const GROUPS = { morning: ['Таңғы', 'Утренние'], evening: ['Кешкі', 'Вечерние'], after: ['Намаздан кейін', 'После намаза'] };
const PLAIN = { fajr: '05:00', dhuhr: '12:30', asr: '16:00' };

export const azkarName = (group) => ({ morning: tr('Таңғы зікірлер', 'Утренние азкары'), evening: tr('Кешкі зікірлер', 'Вечерние азкары'), after: tr('Намаздан кейінгі зікірлер', 'Азкары после намаза') })[group];

export function azkarTime(minutes, times) {
  const at = (key) => minutesOf((times || PLAIN)[key]);
  if (minutes >= at('fajr') && minutes < at('dhuhr')) return 'morning';
  return minutes >= at('asr') ? 'evening' : null;
}

const countsOf = (group, date) => (state.azkar?.date === date ? state.azkar[group] : []);

export async function azkarProgress(group, date) {
  const items = (await loadPrayers()).azkar[group];
  const counts = countsOf(group, date);
  return { done: items.filter((x, i) => (counts[i] || 0) >= x.times).length, total: items.length };
}

export default async function azkar({ params }) {
  const title = tr('Күнделікті зікірлер', 'Ежедневные азкары');
  const data = await loadPrayers();
  const date = today();
  const times = state.place && await dayTimes(state.place, date).catch(() => null);
  let group = Object.hasOwn(GROUPS, params[0]) ? params[0] : azkarTime(nowAt(state.place).minutes, times) || 'after';
  let items = [];
  let counts = [];
  let at = 0;
  let timer;
  let drop = () => {};

  const complete = (i) => counts[i] >= items[i].times;
  const store = () => save({ azkar: { morning: [], evening: [], after: [], ...(state.azkar?.date === date && state.azkar), date, [group]: counts } });

  const arabic = h('p', { class: 'arabic', lang: 'ar', dir: 'rtl' });
  const translit = h('p', { class: 'translit' });
  const meaning = h('p', { class: 'translation' });
  const note = h('p', { class: 'azkar-note' });
  const source = h('span', { class: 'pill' });
  const name = h('h2', {});
  const number = h('span', { class: 'bead-number' });
  const goal = h('span', { class: 'bead-goal' });
  const total = h('span', { class: 'counter-total' });
  const { node: button, fill } = ringDial('button', { type: 'button', 'aria-label': tr('Санау', 'Считать') }, number, goal);
  const text = h('div', { class: 'recite-text' }, arabic, translit, meaning, note);
  const panel = h('section', { class: 'hero panel counter azkar', 'data-sky': 'day', click: (e) => {
    if (!e.target.closest('.counter-tools') && !String(getSelection())) tap();
  } }, h('div', { class: 'azkar-head' }, name, source), text, button,
  h('div', { class: 'counter-tools' }, panelTool('back', tr('Алдыңғы', 'Назад'), () => show(at - 1, true)), total, panelTool('chevron', tr('Келесі', 'Дальше'), () => show(at + 1, true), true)));
  const list = h('div', { class: 'list picks' });
  const groups = h('div', { class: 'azkar-groups' });
  const again = h('button', { type: 'button', class: 'btn quiet', click: () => {
    counts = items.map(() => 0);
    store();
    show(0, true);
  } }, icon('reset'), tr('Басынан бастау', 'Начать сначала'));

  function update() {
    const x = items[at];
    number.textContent = counts[at];
    goal.textContent = `/ ${x.times}`;
    fill(counts[at] / x.times);
    total.textContent = `${at + 1} / ${items.length}`;
    [...list.children].forEach((row, i) => {
      row.setAttribute('aria-pressed', String(i === at));
      row.lastElementChild.replaceChildren(complete(i) ? icon('check') : `${counts[i]} / ${items[i].times}`);
      row.lastElementChild.classList.toggle('done', complete(i));
    });
    again.disabled = !counts.some(Boolean);
  }

  function show(i, jump) {
    clearTimeout(timer);
    at = (i + items.length) % items.length;
    const x = items[at];
    const body = data.texts[x.text];
    name.textContent = tr(...body.title);
    source.textContent = tr(...x.src);
    arabic.textContent = body.ar;
    arabic.classList.toggle('long', body.ar.length > 110);
    translit.textContent = body.tr;
    meaning.textContent = body[state.lang];
    note.textContent = x.note ? tr(...x.note) : '';
    note.hidden = !x.note;
    update();
    if (jump && panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ block: 'start' });
  }

  function tap() {
    if (complete(at)) {
      const open = items.findIndex((_, i) => !complete(i));
      if (open >= 0) show(open, true);
      return;
    }
    counts[at] += 1;
    store();
    const finished = complete(at);
    navigator.vibrate?.(finished ? [60, 50, 60] : 12);
    button.animate([{ scale: 0.97 }, { scale: finished ? 1.05 : 1.01 }, { scale: 1 }], { duration: finished ? 420 : 180, easing: 'cubic-bezier(.2,1.4,.4,1)' });
    update();
    if (!finished) return;
    if (items.every((_, i) => complete(i))) {
      toast(tr(`${azkarName(group)} аяқталды. Қабыл болсын!`, `${azkarName(group)} завершены. Пусть Аллах примет!`));
      return;
    }
    const next = [...items.keys()].map((i) => (at + 1 + i) % items.length).find((i) => !complete(i));
    timer = setTimeout(() => show(next, true), 520);
  }

  function open(value) {
    group = value;
    items = data.azkar[group];
    const saved = countsOf(group, date);
    counts = items.map((x, i) => Math.min(x.times, saved[i] || 0));
    if (group === 'after' && items.every((_, i) => complete(i))) counts = items.map(() => 0);
    history.replaceState(history.state, '', `#/azkar/${group}`);
    groups.replaceChildren(segmented(tr('Уақыты', 'Время'), Object.entries(GROUPS).map(([key, label]) => [key, tr(...label)]), group, open));
    list.replaceChildren(...items.map((x, i) => h('button', { type: 'button', class: 'row', click: () => show(i, true) },
      h('span', { class: 'row-text' }, h('strong', {}, tr(...data.texts[x.text].title)), h('span', { class: 'muted line' }, data.texts[x.text][state.lang])), h('span', { class: 'azkar-count' }))));
    drop();
    drop = setText({
      name: azkarName(group), title: azkarName(group), lines: [],
      items: items.map((x, i) => {
        const body = data.texts[x.text];
        return { mark: i + 1, ar: body.ar, title: `${tr(...body.title)}, ${tr(`${x.times} рет`, `${x.times} р.`)}`, text: `${body[state.lang]} (${tr(...x.src)})`, translit: body.tr };
      }),
      notes: tr('Дереккөз әр зікірдің жанында көрсетілген', 'Источник указан у каждого зикра'),
    });
    show(Math.max(0, items.findIndex((_, i) => !complete(i))));
  }

  const keys = (e) => {
    if (document.querySelector('dialog[open]') || e.target.closest('input')) return;
    const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (move) show(at + move, true);
    else if (e.code === 'Space' && !e.repeat && !e.target.closest('button, a')) tap();
    else return;
    e.preventDefault();
  };
  addEventListener('keydown', keys);
  open(group);
  return {
    title,
    node: h('div', { class: 'stack' }, h('header', { class: 'page-head split' }, h('h1', {}, title), groups),
      h('div', { class: 'two' }, panel, h('div', { class: 'stack side' }, list,
        h('div', { class: 'buttons no-print' }, again, printButton()),
        h('p', { class: 'muted' }, tr('Арабша мәтіні мен нөмірі хадис жинақтарымен салыстырылған. Мағынасының бір бөлігін өзіміз аудардық. Таңғы зікір таң намазынан бесінге дейін, кешкі зікір екіндіден кейін айтылады.', 'Арабский текст и номера сверены со сборниками хадисов. Часть смысловых переводов сделана нами. Утренние азкары говорят от Фаджра до Зухра, вечерние после Асра.'))))),
    destroy: () => {
      clearTimeout(timer);
      drop();
      removeEventListener('keydown', keys);
    },
  };
}
