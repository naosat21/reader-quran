import { ask, facts, h, icon, iconButton, link, ringDial } from '../dom.js';
import { index, pageOf, readHref } from '../data.js';
import { days, formatDate, plural, tr, untilDate } from '../i18n.js';
import { today } from '../prayer.js';
import { save, state } from '../store.js';
import { addDays, currentRamadan, diffDays } from '../time.js';

export const PAGES = 604;
export const bookPages = (n) => tr(`${n}\u00a0бет`, `${n} ${plural(n, 'страница', 'страницы', 'страниц')}`);

const dayStart = (plan, now) => (plan.mark?.date === now ? plan.mark.page : plan.page);

export function dailyGoal(plan, now) {
  const from = dayStart(plan, now);
  const left = Math.max(1, diffDays(now, plan.end) + 1);
  const goal = Math.ceil((PAGES - from) / left);
  return { left, goal, rest: Math.min(goal, Math.max(0, goal - (plan.page - from))) };
}

export const markPage = (plan, value, now) => ({ end: plan.end, page: Math.min(PAGES, Math.max(0, value)), mark: { date: now, page: dayStart(plan, now) } });

function juzMap(done) {
  const starts = index.juzs.map((ref) => pageOf(...ref));
  return h('section', { class: 'card stack' }, h('h2', {}, tr('30 пара', '30 джузов')),
    h('div', { class: 'juz-map' }, index.juzs.map((ref, i) => {
      const end = starts[i + 1] || PAGES + 1;
      const share = Math.min(1, Math.max(0, (done + 1 - starts[i]) / (end - starts[i])));
      return link(readHref(...ref), { class: `juz-tile${share === 1 ? ' done' : ''}`, 'aria-label': `${tr(`${i + 1}-пара`, `Джуз ${i + 1}`)}, ${Math.round(share * 100)}%` },
        h('strong', {}, i + 1), h('span', { class: 'muted' }, tr(`${starts[i]}-бет`, `стр. ${starts[i]}`)),
        h('span', { class: 'level' }, h('span', { style: { width: `${share * 100}%` } })));
    })));
}

function planner(now, begin) {
  const eve = addDays(currentRamadan(now).start, -1);
  const options = [30, 60, 90, 180, 365].map((n) => [addDays(now, n - 1), days(n), n]);
  if (eve > now) options.unshift([eve, tr('Рамазанға дейін', 'До Рамадана'), diffDays(now, eve) + 1]);
  let chosen = 0;
  const number = h('span', { class: 'bead-number' });
  const unit = h('span', { class: 'bead-goal' });
  const until = h('p', { class: 'counter-hint', role: 'status' });
  const picks = h('div', { class: 'panel-chips', role: 'group', 'aria-label': tr('Мерзімі', 'Срок') }, options.map(([, label], i) =>
    h('button', { type: 'button', click: () => pick(i) }, label)));
  const pick = (i) => {
    chosen = i;
    const [end, , n] = options[i];
    const daily = Math.ceil(PAGES / n);
    number.textContent = daily;
    unit.textContent = tr('бет күн сайын', `${plural(daily, 'страница', 'страницы', 'страниц')} в день`);
    until.textContent = tr(`Хатым ${untilDate(end)} аяқталады`, `Хатм завершится ${formatDate(end, true)}`);
    [...picks.children].forEach((button, j) => button.setAttribute('aria-pressed', String(i === j)));
  };
  pick(0);
  return h('section', { class: 'hero panel', 'data-sky': 'day' },
    h('div', { class: 'panel-title' }, h('h2', {}, tr('Қанша уақытта оқып шығасыз?', 'За какой срок хотите прочитать?'))),
    ringDial('div', {}, number, unit).node, until, picks,
    h('div', { class: 'panel-buttons' }, h('button', { type: 'button', class: 'btn light', click: () => begin(options[chosen][0]) }, tr('Жоспарды бастау', 'Начать план'))));
}

export default async function khatm({ refresh }) {
  const title = tr('Хатым жоспары', 'План хатма');
  const now = today();
  const plan = state.khatm;
  const page = (panel, ...side) => ({ title, node: h('div', { class: 'stack' },
    h('header', { class: 'page-head' }, h('h1', {}, title), h('p', { class: 'muted' }, tr('Құранды басынан аяғына дейін оқып шығу: 604 бет.', 'Прочитать Коран от начала до конца: 604 страницы.'))),
    h('div', { class: 'two' }, panel, h('div', { class: 'stack side' }, side))) });
  if (!plan) {
    return page(planner(now, (end) => {
      save({ khatm: { end, page: 0 } });
      refresh();
    }), juzMap(0));
  }
  const { left, rest } = dailyGoal(plan, now);
  const next = index.pages[Math.min(PAGES - 1, plan.page)];
  const finished = plan.page >= PAGES;
  const move = (value) => {
    save({ khatm: markPage(plan, value, now) });
    refresh();
  };
  const input = h('input', { type: 'text', inputmode: 'numeric', maxlength: 3, class: 'field number', value: String(plan.page), 'aria-label': tr('Оқылған бет', 'Прочитано страниц') });
  const bump = (n) => {
    input.value = String(Math.min(PAGES, Math.max(0, (Math.trunc(+input.value) || 0) + n)));
  };
  const { node: dial, fill } = ringDial('div', {}, h('span', { class: 'bead-number' }, `${Math.floor((plan.page / PAGES) * 100)}%`), h('span', { class: 'bead-goal' }, `${plan.page} / ${PAGES}`));
  fill(plan.page / PAGES);
  const panel = h('section', { class: 'hero panel', 'data-sky': 'day' },
    h('div', { class: 'panel-title' }, h('h2', {}, finished ? tr('Хатым аяқталды. Алла қабыл етсін!', 'Хатм завершён. Пусть Аллах примет!') : rest ? tr(`Бүгін ${bookPages(rest)} оқыңыз`, `Сегодня: ${bookPages(rest)}`) : tr('Бүгінгі үлес оқылды', 'На сегодня всё прочитано'))), dial,
    !finished && h('div', { class: 'panel-buttons' },
      rest > 0 && h('button', { type: 'button', class: 'btn clear', click: () => move(plan.page + rest) }, icon('check'), tr(`${bookPages(rest)} оқылды`, `Прочитано ${rest} стр.`)),
      link(readHref(...next), { class: 'btn light' }, icon('book'), tr(`${plan.page + 1}-беттен оқу`, `Читать со стр. ${plan.page + 1}`))));
  return page(panel,
    h('section', { class: 'card stack' }, h('h2', {}, tr('Жоспар', 'План')),
      facts([[tr('Аяқталу күні', 'Завершение'), formatDate(plan.end, true)], [tr('Қалған уақыт', 'Осталось'), days(left)], [tr('Қалған бет', 'Осталось страниц'), PAGES - plan.page]]),
      h('div', { class: 'inline' }, h('span', { class: 'grow' }, tr('Оқылған бет', 'Прочитано страниц')),
        h('span', { class: 'stepper' }, iconButton('minus', tr('Азайту', 'Меньше'), () => bump(-1)), input, iconButton('plus', tr('Көбейту', 'Больше'), () => bump(1))),
        h('button', { type: 'button', class: 'btn quiet', click: () => move(Math.trunc(+input.value) || 0) }, tr('Сақтау', 'Сохранить'))),
      h('button', { type: 'button', class: 'btn quiet', click: () => {
        ask(tr('Жаңа жоспар', 'Новый план'), tr('Қазіргі жоспар мен оқылған беттер өшіріледі.', 'Текущий план и прочитанные страницы удалятся.'), tr('Өшіру', 'Удалить'), tr('Болдырмау', 'Отмена'), () => {
          save({ khatm: null });
          refresh();
        });
      } }, tr('Жаңа жоспар құру', 'Создать новый план'))), juzMap(plan.page));
}
