import { h, icon, link, segmented } from '../dom.js';
import { index, readHref } from '../data.js';
import { days, duration, formatDate, tr } from '../i18n.js';
import { save, state } from '../store.js';
import { addDays, diffDays, minutesOf } from '../time.js';
import { bookPages, dailyGoal, markPage, PAGES } from './khatm.js';
import { QADR_EVE } from './ramadan.js';

const LAST_TEN = 20;
const AFTER_IFTAR = 60;

const DUAS = {
  suhur: () => [tr('Сәресі', 'Сухур'), {
    text: tr('Алла Тағаланың разылығы үшін таң атқаннан күн батқанға дейін Рамазан айының оразасын ұстауға ниет еттім.', 'Ради довольства Всевышнего Аллаха намереваюсь держать пост месяца Рамадан от рассвета до заката.'),
    note: tr('Ораза ниеті. Ниет жүрекпен жасалады, тілмен айтқан да жақсы. Дереккөз: informburo.kz', 'Намерение поста. Оно совершается сердцем, хорошо произнести и вслух. Источник: informburo.kz'),
  }],
  iftar: () => [tr('Ауызашар', 'Ифтар'), {
    arabic: 'ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ',
    text: tr('Шөл басылды, тамырларға нәр жүгірді, Алла қаласа, сауабы жазылды.', 'Жажда ушла, жилы напитались влагой, и награда записана, если пожелает Аллах.'),
    more: tr('Уа, Жаратқан Ием! Сенің разылығың үшін ораза ұстадым, Саған иман келтірдім, Саған тәуекел еттім, Сен берген ризықпен ауыз аштым. Уа, кешірімді Алла! Менің алдыңғы және соңғы күнә-кемшіліктерімді кешір!', 'О Создатель! Ради Твоего довольства я держал пост, в Тебя уверовал, на Тебя уповаю, Твоим уделом разговелся. О Прощающий Аллах! Прости мои прошлые и будущие грехи!'),
    note: tr('Арабшасы: Әбу Дәуіт, 2357. Қазақшасы: informburo.kz', 'Арабский текст: Абу Дауд, 2357. Дуа на казахском: informburo.kz, перевод наш'),
  }],
  qadr: () => [tr('Қадір түні', 'Кадыр'), {
    arabic: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي',
    text: tr('Я, Алла, расында, Сен – Кешірімдісің, кешіруді жақсы көресің. Мені кешіре гөр.', 'О Аллах, поистине, Ты Прощающий и любишь прощать, прости же меня.'),
    note: tr('Айша анамызға Пайғамбарымыз ﷺ үйреткен дұға. Ибн Мәжә, 3850', 'Этой дуа Пророк ﷺ научил Аишу. Ибн Маджа, 3850'),
  }],
};

export const isFasting = (r, date) => date >= addDays(r.start, -1) && date < r.eid;

const isOver = (r, date, minutes, times) => Boolean(times) && addDays(date, 1) === r.eid && minutes >= minutesOf(times.maghrib);

function suited(r, date, minutes, times) {
  if (!times || isOver(r, date, minutes, times)) return 'iftar';
  const day = diffDays(r.start, date);
  if (day >= 0 && minutes >= minutesOf(times.fajr) && minutes < minutesOf(times.maghrib) + AFTER_IFTAR) return 'iftar';
  return minutes >= minutesOf(times.maghrib) && day >= LAST_TEN - 1 ? 'qadr' : 'suhur';
}

export function monthCard(r, date, minutes, times) {
  const over = isOver(r, date, minutes, times);
  const day = diffDays(r.start, date);
  const qadr = addDays(r.start, QADR_EVE);
  const cells = Array.from({ length: r.length }, (_, i) =>
    h('span', { class: `${i < day || over ? 'past' : i === day ? 'now' : ''}${i === QADR_EVE ? ' qadr' : ''}` }, i + 1));
  const time = (label, value) => h('div', {}, h('span', { class: 'muted' }, label), h('strong', {}, value));
  return h('section', { class: 'card stack fasting-month' },
    h('header', { class: 'widget-head' }, h('h2', {}, over ? tr('Рамазан аяқталды, қабыл болсын!', 'Рамадан завершён, пусть Аллах примет!') : day < 0 ? tr('Рамазан ертең басталады', 'Рамадан начинается завтра') : tr(`Рамазанның ${day + 1}-күні`, `${day + 1}-й день Рамадана`)),
      link('#/ramadan', { class: 'ref' }, tr('Ораза кестесі', 'График'))),
    h('div', { class: 'fast-days', 'aria-hidden': 'true' }, cells),
    day >= 0 && times && h('div', { class: 'fast-times' },
      time(tr('Ауыз бекіту', 'Сухур до'), times.fajr), time(tr('Ауызашар', 'Ифтар'), times.maghrib),
      time(tr('Ұзақтығы', 'Длина поста'), duration(minutesOf(times.maghrib) - minutesOf(times.fajr)))),
    h('p', { class: 'muted' }, date <= qadr
      ? tr(`Қадір түні: ${formatDate(qadr)} кешінде. Ораза айт: ${formatDate(r.eid)}.`, `Ночь Кадыр: вечером ${formatDate(qadr)}. Ораза айт: ${formatDate(r.eid)}.`)
      : tr(`Ораза айт: ${formatDate(r.eid)}.`, `Ораза айт: ${formatDate(r.eid)}.`)));
}

export function fastingDua(r, date, minutes, times) {
  const body = h('div', { class: 'stack' });
  const tabs = h('div', {});
  const show = (key) => {
    const dua = DUAS[key]()[1];
    tabs.replaceChildren(segmented(tr('Дұға', 'Дуа'), Object.entries(DUAS).map(([k, make]) => [k, make()[0]]), key, show));
    body.replaceChildren(
      dua.arabic ? h('p', { class: 'arabic', lang: 'ar', dir: 'rtl' }, dua.arabic) : '',
      h('p', { class: 'translation' }, dua.text),
      dua.more ? h('p', { class: 'translation more' }, dua.more) : '',
      h('p', { class: 'muted small-note' }, dua.note));
  };
  show(suited(r, date, minutes, times));
  return h('section', { class: 'card stack fasting-dua' }, h('h2', {}, tr('Рамазан дұғалары', 'Дуа Рамадана')), tabs, body);
}

export function khatmCard(r, date, refresh) {
  const plan = state.khatm;
  const last = addDays(r.eid, -1);
  const change = (khatm) => () => {
    save({ khatm });
    refresh();
  };
  if (!plan || plan.end < date) {
    const left = diffDays(date, r.eid);
    const daily = Math.ceil(PAGES / left);
    return h('section', { class: 'card stack fasting-khatm' }, h('h2', {}, tr('Рамазанда хатым', 'Хатм в Рамадан')),
      h('p', {}, tr(`Күніне ${bookPages(daily)}, яғни әр намаздан кейін ${Math.ceil(daily / 5)} бет оқысаңыз, айдың соңына дейін ${days(left)}де Құранды толық оқып шығасыз.`, `По ${bookPages(daily)} в день, то есть по ${Math.ceil(daily / 5)} после каждого намаза, и за ${days(left)} вы прочитаете весь Коран.`)),
      h('button', { type: 'button', class: 'btn', click: change({ end: last, page: 0 }) }, icon('target'), tr('Жоспарды бастау', 'Начать план')));
  }
  const goal = dailyGoal(plan, date);
  const next = index.pages[Math.min(PAGES - 1, plan.page)];
  const finished = plan.page >= PAGES;
  const status = finished ? tr('Хатым аяқталды. Алла қабыл етсін!', 'Хатм завершён. Пусть Аллах примет!')
    : goal.rest ? tr(`Бүгін ${bookPages(goal.rest)} қалды`, `Сегодня осталось: ${bookPages(goal.rest)}`) : tr('Бүгінгі үлес оқылды', 'На сегодня всё прочитано');
  return h('section', { class: 'card stack fasting-khatm' },
    h('header', { class: 'widget-head' }, h('h2', {}, tr('Рамазанда хатым', 'Хатм в Рамадан')), link('#/khatm', { class: 'ref' }, tr('Жоспар', 'План'))),
    h('div', {}, h('strong', { class: 'khatm-status' }, status), h('span', { class: 'level', role: 'img', 'aria-label': `${plan.page} / ${PAGES}` }, h('span', { style: { width: `${(plan.page / PAGES) * 100}%` } })),
      h('span', { class: 'muted khatm-row' }, h('span', {}, `${plan.page} / ${PAGES}`), h('span', {}, tr(`${formatDate(plan.end)} күніне дейін`, `до ${formatDate(plan.end)}`)))),
    !finished && h('div', { class: 'buttons' },
      goal.rest > 0 && h('button', { type: 'button', class: 'btn quiet', click: change(markPage(plan, plan.page + goal.rest, date)) }, icon('check'), tr('Оқылды', 'Прочитано')),
      link(readHref(...next), { class: 'btn' }, icon('book'), tr(`${plan.page + 1}-беттен оқу`, `Читать со стр. ${plan.page + 1}`))));
}
