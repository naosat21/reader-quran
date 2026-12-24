import { h, icon, link, panelTool, segmented } from '../dom.js';
import { loadPrayers } from '../data.js';
import { tr } from '../i18n.js';
import { printButton, setText } from '../print.js';
import { save, state } from '../store.js';
import { drawPose } from './poses.js';

const TYPES = {
  wudu: ['Дәрет алу', 'Омовение', 'Намаз алдындағы тазалық', 'Чистота перед намазом'],
  two: ['2 рәкат', '2 ракаата', 'Таң намазы, сүннет намаздар', 'Фаджр и сунна-намазы'],
  three: ['3 рәкат парыз', '3 ракаата фард', 'Ақшам намазы', 'Магриб'],
  four: ['4 рәкат парыз', '4 ракаата фард', 'Бесін, екінті, құптан', 'Зухр, аср, иша'],
  sunnah: ['4 рәкат сүннет', '4 ракаата сунна', 'Бесіннің парызынан бұрын', 'Перед фардом Зухра'],
  witr: ['Үтір', 'Витр', 'Құптаннан кейінгі 3 рәкат', '3 ракаата после Иши'],
};
const COUNT = { two: 2, three: 3, four: 4, sunnah: 4, witr: 3 };
const LEVELS = [null, ['Уәжіп', 'Ваджиб'], ['Парыз', 'Фард']];
const TABLE = [
  ['Таң', 'Фаджр', ['2 сүннет', '2 парыз'], ['2 сунна', '2 фард']],
  ['Бесін', 'Зухр', ['4 сүннет', '4 парыз', '2 сүннет'], ['4 сунна', '4 фард', '2 сунна']],
  ['Екінті', 'Аср', ['4 парыз'], ['4 фард']],
  ['Ақшам', 'Магриб', ['3 парыз', '2 сүннет'], ['3 фард', '2 сунна']],
  ['Құптан', 'Иша', ['4 парыз', '2 сүннет', '3 үтір'], ['4 фард', '2 сунна', '3 витр']],
];

function sequence(type, { wudu, steps }) {
  if (type === 'wudu') return wudu.map((x) => ({ ...x, part: 0 }));
  const list = [];
  const total = COUNT[type];
  const fard = type === 'three' || type === 'four';
  for (let part = 1; part <= total; part++) {
    const add = (...keys) => keys.forEach((key) => list.push({ ...steps[key], part }));
    if (part === 1) add('intent', 'takbir', 'sana', 'fatiha');
    else add(fard && part > 2 ? 'fatiha3' : 'fatiha2');
    if (!fard || part <= 2) add('surah');
    if (type === 'witr' && part === total) add('qunut');
    add('ruku', 'qauma', 'sajda', 'jalsa', 'sajda2');
    if (part === total) add('last', 'dua', 'right', 'left');
    else if (part === 2) add('first');
  }
  return list;
}

const partName = (part) => tr(`${part}-рәкат`, `${part}-й ракаат`);

export default async function namaz({ params }) {
  const title = tr('Намаз үйрену', 'Как совершать намаз');
  const data = await loadPrayers();
  let type = Object.hasOwn(TYPES, params[0]) ? params[0] : 'wudu';
  let items = [];
  let at = 0;
  let drop = () => {};

  const panel = h('section', { class: 'hero panel lesson', 'data-sky': 'day', 'aria-live': 'polite' });
  const list = h('div', { class: 'list lesson-list' });
  const types = h('div', { class: 'phrases', role: 'group', 'aria-label': tr('Түрі', 'Вид') }, Object.entries(TYPES).map(([key, x]) =>
    h('button', { type: 'button', class: 'phrase-item', 'data-type': key, click: () => open(key) },
      h('span', { class: 'row-text' }, h('strong', {}, tr(x[0], x[1])), h('small', {}, tr(x[2], x[3]))))));
  const person = h('div', { class: 'lesson-person' });

  const say = (key) => {
    const x = data.texts[key];
    return h('div', { class: `say${x.ar.length > 90 ? ' long' : ''}` },
      h('p', { class: 'arabic', lang: 'ar', dir: 'rtl' }, x.ar), h('p', { class: 'translit' }, x.tr), h('p', {}, x[state.lang]));
  };

  const show = (i, jump) => {
    at = Math.max(0, Math.min(items.length - 1, i));
    const step = items[at];
    const level = LEVELS[step.level];
    const back = panelTool('back', tr('Артқа', 'Назад'), () => show(at - 1, true));
    const next = panelTool('chevron', tr('Келесі', 'Дальше'), () => show(at + 1, true), true);
    back.disabled = at === 0;
    next.disabled = at === items.length - 1;
    panel.classList.toggle('dense', step.say.some((key) => data.texts[key].ar.length > 60));
    panel.replaceChildren(
      h('div', { class: 'lesson-head' },
        h('span', { class: 'pill' }, step.part ? partName(step.part) : tr('Дәрет', 'Омовение')),
        level && h('span', { class: 'pill gold' }, tr(...level)),
        step.times > 0 && h('span', { class: 'pill' }, tr(`${step.times} рет`, step.times === 1 ? '1 раз' : `${step.times} раза`))),
      drawPose(step.pose, state.namaz === 'woman'),
      h('div', { class: 'lesson-text' }, h('h2', {}, tr(...step.title)), h('p', {}, tr(...step.text[state.namaz]))),
      step.say.length > 0 ? h('div', { class: 'lesson-say' }, step.say.map(say)) : '',
      h('div', { class: 'counter-tools' }, back, h('span', { class: 'counter-total' }, `${at + 1} / ${items.length}`), next));
    list.querySelectorAll('.row').forEach((row, n) => row.setAttribute('aria-pressed', String(n === at)));
    if (jump) {
      const row = list.querySelector('[aria-pressed="true"]');
      if (list.scrollHeight > list.clientHeight + 4) list.scrollTo({ top: row.offsetTop - list.clientHeight / 2, behavior: 'smooth' });
      if (panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ block: 'start' });
    }
  };

  const drawList = () => {
    const parts = [...new Set(items.map((x) => x.part))];
    list.replaceChildren(...parts.map((part) => h('section', { class: 'picks' }, part > 0 && h('h2', {}, partName(part)),
      items.map((x, i) => x.part === part && h('button', { type: 'button', class: 'row', click: () => show(i, true) }, h('span', { class: 'num' }, i + 1), h('span', { class: 'row-text' }, tr(...x.title)))))));
    list.scrollTop = 0;
  };

  const drawPerson = () => person.replaceChildren(segmented(tr('Кім үшін', 'Для кого'), [['man', tr('Ер адам', 'Мужчина')], ['woman', tr('Әйел адам', 'Женщина')]], state.namaz, (value) => {
    save({ namaz: value });
    drawPerson();
    sheet();
    show(at);
  }));

  function sheet() {
    drop();
    const [kk, ru] = TYPES[type];
    const name = type === 'wudu' ? tr(kk, ru) : tr(`Намаз: ${kk}`, `Намаз: ${ru}`);
    drop = setText({
      name, title: name, lines: [state.namaz === 'woman' ? tr('Әйел адамдарға', 'Для женщин') : tr('Ер адамдарға', 'Для мужчин')],
      items: items.map((x, i) => ({
        mark: i + 1, title: `${x.part ? `${partName(x.part)}. ` : ''}${tr(...x.title)}`,
        text: [tr(...x.text[state.namaz]), x.times > 1 && tr(` ${x.times} рет.`, ` ${x.times} раза.`)],
        translit: x.say.map((key) => data.texts[key].tr).join('. '), ar: x.say.map((key) => data.texts[key].ar).join(' — '),
      })),
      notes: tr('Ханафи мәзһабы. Дереккөз: ҚМДБ, namaz.muftyat.kz', 'Ханафитский мазхаб. Источник: ДУМК, namaz.muftyat.kz'),
    });
  }

  function open(key) {
    type = key;
    items = sequence(type, data);
    history.replaceState(history.state, '', `#/namaz/${type}`);
    [...types.children].forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.type === type)));
    types.querySelector('[aria-pressed="true"]').scrollIntoView({ block: 'nearest', inline: 'center' });
    drawList();
    sheet();
    show(0);
  }

  const keys = (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!move || document.querySelector('dialog[open]') || e.target.closest('input')) return;
    e.preventDefault();
    show(at + move, true);
  };
  addEventListener('keydown', keys);
  items = sequence(type, data);
  [...types.children].forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.type === type)));
  drawPerson();
  drawList();
  sheet();
  show(0);

  return {
    title,
    mounted: () => types.scrollTo({ left: types.querySelector('[aria-pressed="true"]').offsetLeft - 60 }),
    node: h('div', { class: 'stack' }, h('header', { class: 'page-head split' }, h('h1', {}, title), person),
      h('div', { class: 'two lessons' }, panel, h('div', { class: 'stack side' }, types, list,
        h('section', { class: 'card stack' }, h('h2', {}, tr('Бес уақыт намаздың рәкаттары', 'Ракааты пяти намазов')),
          h('dl', { class: 'rakats' }, TABLE.map(([kk, ru, a, b]) => h('div', {}, h('dt', {}, tr(kk, ru)), h('dd', {}, tr(a, b).map((x) => h('span', { class: /парыз|фард/.test(x) ? 'tag main' : 'tag' }, x))))))),
        link('#/azkar/after', { class: 'card continue' }, icon('beads'), h('strong', { class: 'grow' }, tr('Намаздан кейінгі зікірлер', 'Азкары после намаза')), icon('chevron')),
        h('section', { class: 'card stack no-print' }, h('p', { class: 'muted' }, tr('Ханафи мәзһабы бойынша. Дереккөз: ҚМДБ, namaz.muftyat.kz. Құныт дұғасы: islam.kz. Арабша дыбысты кирилл әрпі толық бермейді, күмәнді жерін имамнан сұраңыз.', 'По ханафитскому мазхабу. Источник: ДУМК, namaz.muftyat.kz. Дуа Кунут: islam.kz, перевод на русский наш. Кириллица не передаёт все арабские звуки, в сомнениях спросите имама.')), printButton())))),
    destroy: () => {
      drop();
      removeEventListener('keydown', keys);
    },
  };
}
