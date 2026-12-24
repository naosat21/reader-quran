import { h, icon, openSheet, toast } from '../dom.js';
import { loadCities } from '../data.js';
import { tr } from '../i18n.js';
import { kzPlace, locate, searchWorld } from '../prayer.js';
import { save } from '../store.js';

const RUSSIAN = {
  'усть-каменогорск': 'өскемен', 'уральск': 'орал', 'кызылорда': 'қызылорда', 'караганда': 'қарағанды', 'актобе': 'ақтөбе', 'актау': 'ақтау',
  'костанай': 'қостанай', 'кокшетау': 'көкшетау', 'петропавловск': 'петропавл', 'туркестан': 'түркістан', 'талдыкорган': 'талдықорған',
  'жезказган': 'жезқазған', 'конаев': 'қонаев', 'капчагай': 'қонаев', 'экибастуз': 'екібастұз', 'балхаш': 'балқаш', 'темиртау': 'теміртау',
  'сатпаев': 'сәтпаев', 'жанаозен': 'жаңаөзен', 'сарыагаш': 'сарыағаш', 'каскелен': 'қаскелең', 'талгар': 'талғар', 'аксай': 'ақсай',
  'кульсары': 'құлсары', 'аральск': 'арал', 'аркалык': 'арқалық', 'косшы': 'қосшы', 'риддер': 'риддер', 'лисаковск': 'лисаков', 'хромтау': 'хромтау',
};
const REGIONS = {
  'Абай облысы': 'Абайская область', 'Ақмола облысы': 'Акмолинская область', 'Ақтөбе облысы': 'Актюбинская область', 'Алматы облысы': 'Алматинская область',
  'Атырау облысы': 'Атырауская область', 'Батыс Қазақстан облысы': 'Западно-Казахстанская область', 'Жамбыл облысы': 'Жамбылская область', 'Жетісу облысы': 'Жетысуская область',
  'Қарағанды облысы': 'Карагандинская область', 'Қостанай облысы': 'Костанайская область', 'Қызылорда облысы': 'Кызылординская область', 'Маңғыстау облысы': 'Мангистауская область',
  'Павлодар облысы': 'Павлодарская область', 'Солтүстік Қазақстан облысы': 'Северо-Казахстанская область', 'Түркістан облысы': 'Туркестанская область', 'Ұлытау облысы': 'Улытауская область',
  'Шығыс Қазақстан облысы': 'Восточно-Казахстанская область', 'Республикалық маңызы бар қалалар': 'Город республиканского значения',
};
const areaName = (area) => tr(area.replace('Республикалық маңызы бар қалалар', 'Республикалық маңызы бар қала'),
  area.split(', ').map((part) => REGIONS[part] || part.replace(/^(.+) ауданы$/, 'район $1')).join(', '));
const LETTERS = { ә: 'а', ғ: 'г', қ: 'к', ң: 'н', ө: 'о', ұ: 'у', ү: 'у', һ: 'х', і: 'и', ё: 'е', ы: 'и', й: 'и' };
const fold = (text) => text.toLowerCase().replace(/./gu, (c) => LETTERS[c] || c);
const MAIN = ['Астана', 'Алматы', 'Шымкент', 'Қарағанды', 'Ақтөбе', 'Тараз', 'Павлодар', 'Өскемен', 'Семей', 'Атырау', 'Қостанай', 'Қызылорда', 'Орал', 'Петропавл', 'Ақтау', 'Түркістан', 'Көкшетау', 'Талдықорған', 'Жезқазған', 'Қонаев'].map((n) => `${n} қаласы`);

function searchKazakhstan(cities, query) {
  const aliases = Object.entries(RUSSIAN).filter(([ru]) => ru.startsWith(query.toLowerCase())).map(([, kk]) => fold(kk));
  const needles = [fold(query), ...aliases];
  return cities
    .map((city) => {
      const name = fold(city[0]);
      const starts = needles.some((n) => name.startsWith(n));
      const rank = (starts ? 0 : 2) + (city[0].endsWith('қаласы') ? 0 : 1);
      return [rank, city, starts || needles.some((n) => name.includes(n))];
    })
    .filter((x) => x[2])
    .sort((a, b) => a[0] - b[0])
    .slice(0, 40)
    .map((x) => x[1]);
}

export function choosePlace(changed) {
  openSheet(tr('Қаланы таңдау', 'Выбор города'), tr('Жабу', 'Закрыть'), (close) => {
    let scope = 'kz';
    let ticket = 0;
    let timer;
    const list = h('div', { class: 'list', role: 'status' });
    const pick = (place) => {
      if (!place) return;
      save({ place });
      close();
      changed();
    };
    const row = (place) => h('button', { type: 'button', class: 'row', click: () => pick(place) },
      h('span', { class: 'row-text' }, h('strong', {}, place.name), h('span', { class: 'muted' }, areaName(place.area))));
    const message = (text) => list.replaceChildren(h('p', { class: 'muted pad' }, text));

    const input = h('input', { type: 'search', class: 'field', autocomplete: 'off', maxlength: 60, input: () => {
      clearTimeout(timer);
      timer = setTimeout(draw, scope === 'kz' ? 120 : 450);
    } });

    const locateButton = h('button', { type: 'button', class: 'btn', click: async () => {
      locateButton.disabled = true;
      try {
        pick(await locate(tr('Менің тұрған жерім', 'Моё местоположение')));
      } catch {
        toast(tr('Тұрған жеріңіз анықталмады. Қаланы тізімнен таңдаңыз.', 'Не удалось определить место. Выберите город из списка.'));
      }
      locateButton.disabled = false;
    } }, icon('pin'), tr('Тұрған жерімді анықтау', 'Определить моё место'));

    async function draw() {
      const mine = ++ticket;
      const query = input.value.trim();
      const hint = scope === 'kz' ? tr('Қала немесе ауыл', 'Город или село') : tr('Қала атауы, мысалы Стамбул', 'Город мира, например Стамбул');
      input.placeholder = hint;
      input.setAttribute('aria-label', hint);
      try {
        let places;
        if (scope === 'kz') {
          const cities = await loadCities();
          places = (query ? searchKazakhstan(cities, query) : MAIN.map((n) => cities.find((c) => c[0] === n)).filter(Boolean)).map(kzPlace);
        } else if (query.length < 2) {
          message(tr('Қаланың атын орысша немесе ағылшынша жазыңыз.', 'Введите название города на русском или английском.'));
          return;
        } else {
          message(tr('Ізделіп жатыр…', 'Ищем…'));
          places = await searchWorld(query);
        }
        if (mine !== ticket) return;
        if (places.length) list.replaceChildren(...places.map(row));
        else message(tr('Ештеңе табылмады. Жазылуын тексеріңіз.', 'Ничего не найдено. Проверьте написание.'));
      } catch {
        if (mine === ticket) message(tr('Тізім жүктелмеді. Интернетті тексеріңіз.', 'Список не загрузился. Проверьте интернет.'));
      }
    }

    const tabs = h('div', { class: 'segmented', role: 'group', 'aria-label': tr('Аймақ', 'Регион') });
    const drawTabs = () => tabs.replaceChildren(...[['kz', tr('Қазақстан', 'Казахстан')], ['world', tr('Басқа елдер', 'Другие страны')]].map(([key, label]) =>
      h('button', { type: 'button', 'aria-pressed': String(scope === key), click: () => {
        scope = key;
        drawTabs();
        draw();
      } }, label)));
    drawTabs();
    draw();
    return h('div', { class: 'stack' }, locateButton, tabs, h('div', { class: 'search' }, icon('search'), input), list);
  }, { className: 'tall' });
}

export const placeButton = (place, changed) =>
  h('button', { type: 'button', class: 'btn quiet', click: () => choosePlace(changed) }, icon('pin'), place ? place.name : tr('Қаланы таңдау', 'Выбрать город'));
