import { ask, h, icon, iconButton, link } from '../dom.js';
import { index, pageOf, readHref, refTitle } from '../data.js';
import { days, formatDate, plural, tr } from '../i18n.js';
import { today } from '../prayer.js';
import { save, state } from '../store.js';
import { addDays, currentRamadan, diffDays } from '../time.js';

const PAGES = 604;
const pages = (n) => tr(`${n} бет`, `${n} ${plural(n, 'страница', 'страницы', 'страниц')}`);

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

export default async function khatm({ refresh }) {
  const title = tr('Хатым жоспары', 'План хатма');
  const now = today();
  const head = h('header', { class: 'page-head' }, h('h1', {}, title), h('p', { class: 'muted' }, tr('Құранды басынан аяғына дейін оқып шығу: 604 бет.', 'Прочитать Коран от начала до конца: 604 страницы.')));
  const plan = state.khatm;
  if (!plan) {
    const begin = (end) => {
      save({ khatm: { end, page: 0 } });
      refresh();
    };
    const r = currentRamadan(now);
    const eve = addDays(r.start, -1);
    const options = [30, 60, 90, 180, 365].map((n) => [addDays(now, n - 1), days(n), n]);
    if (eve > now) options.unshift([eve, tr('Рамазанға дейін', 'До Рамадана'), diffDays(now, eve) + 1]);
    return { title, node: h('div', { class: 'stack' }, head, h('div', { class: 'list' }, options.map(([end, label, n]) =>
      h('button', { type: 'button', class: 'row', click: () => begin(end) },
        h('span', { class: 'row-text' }, h('strong', {}, label), h('span', { class: 'muted' }, tr(`Күніне ${pages(Math.ceil(PAGES / n))}, ${formatDate(end, true)} дейін`, `По ${Math.ceil(PAGES / n)} стр. в день, до ${formatDate(end, true)}`))), icon('chevron')))), juzMap(0)) };
  }
  const left = Math.max(1, diffDays(now, plan.end) + 1);
  const daily = Math.ceil((PAGES - plan.page) / left);
  const next = index.pages[Math.min(PAGES - 1, plan.page)];
  const move = (page) => {
    save({ khatm: { ...plan, page: Math.min(PAGES, Math.max(0, page)) } });
    refresh();
  };
  const percent = Math.floor((plan.page / PAGES) * 100);
  const input = h('input', { type: 'text', inputmode: 'numeric', maxlength: 3, class: 'field number', value: String(plan.page), 'aria-label': tr('Оқылған бет', 'Прочитано страниц') });
  const bump = (n) => {
    input.value = String(Math.min(PAGES, Math.max(0, (Math.trunc(+input.value) || 0) + n)));
  };
  return {
    title,
    node: h('div', { class: 'stack' }, head,
      h('section', { class: 'card stack' },
        h('p', { class: 'angle' }, `${percent}%`),
        h('div', { class: 'progress', role: 'progressbar', 'aria-valuenow': percent, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': title }, h('span', { style: { width: `${percent}%` } })),
        plan.page >= PAGES
          ? h('p', {}, tr('Хатым аяқталды. Алла қабыл етсін!', 'Хатм завершён. Пусть Аллах примет!'))
          : [h('p', {}, tr(`${plan.page} бет оқылды. ${days(left)} қалды, күніне ${pages(daily)}.`, `Прочитано: ${pages(plan.page)}. Осталось ${days(left)}, по ${daily} стр. в день.`)),
            h('div', { class: 'buttons' },
              link(readHref(...next), { class: 'btn' }, icon('book'), tr(`${plan.page + 1}-беттен оқу: ${refTitle(...next)}`, `Читать со стр. ${plan.page + 1}: ${refTitle(...next)}`)),
              h('button', { type: 'button', class: 'btn quiet', click: () => move(plan.page + daily) }, icon('check'), tr(`Бүгінгі ${pages(daily)} оқылды`, `Прочитано сегодня: ${daily} стр.`)))]),
      h('div', { class: 'card inline' }, h('span', { class: 'grow' }, tr('Оқылған бетті түзету', 'Исправить страницу')),
        h('span', { class: 'stepper' }, iconButton('minus', tr('Азайту', 'Меньше'), () => bump(-1)), input, iconButton('plus', tr('Көбейту', 'Больше'), () => bump(1))),
        h('button', { type: 'button', class: 'btn quiet', click: () => move(Math.trunc(+input.value) || 0) }, tr('Сақтау', 'Сохранить'))),
      h('button', { type: 'button', class: 'btn quiet', click: () => {
        ask(tr('Жаңа жоспар', 'Новый план'), tr('Қазіргі жоспар мен оқылған беттер өшіріледі.', 'Текущий план и прочитанные страницы удалятся.'), tr('Өшіру', 'Удалить'), tr('Болдырмау', 'Отмена'), () => {
          save({ khatm: null });
          refresh();
        });
      } }, tr('Жаңа жоспар құру', 'Создать новый план')), juzMap(plan.page)),
  };
}
