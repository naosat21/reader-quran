import { download, facts, h, icon, segmented, toast } from '../dom.js';
import { loadAllSurahs, loadCities } from '../data.js';
import { desktop } from '../chrome.js';
import { tr } from '../i18n.js';
import { today } from '../prayer.js';
import { reciterList } from '../player.js';
import { exportState, importState, save, state } from '../store.js';
import { canInstall, install } from '../install.js';
import { choosePlace } from './place.js';
import { displaySettings } from './reader.js';
import { tiles } from './home.js';

const section = (title, ...kids) => h('section', { class: 'card stack' }, h('h2', {}, title), kids);
const part = (label, control) => h('div', { class: 'part' }, h('h3', {}, label), control);

function offline() {
  const button = h('button', { type: 'button', class: 'btn', click: async () => {
    button.disabled = true;
    try {
      await Promise.all([loadCities(), loadAllSurahs((p) => {
        button.textContent = `${Math.round(p * 100)}%`;
      })]);
      button.textContent = tr('Дайын, интернетсіз ашылады', 'Готово, откроется без интернета');
    } catch {
      button.disabled = false;
      button.textContent = tr('Қайталау', 'Повторить');
      toast(tr('Жүктеу үзілді. Интернетті тексеріңіз.', 'Загрузка прервалась. Проверьте интернет.'));
    }
  } }, icon('download'), tr('Барлық сүрені жүктеу', 'Скачать все суры'));
  return button;
}

function backup(refresh) {
  const input = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, change: async () => {
    const [file] = input.files;
    input.value = '';
    if (!file) return;
    try {
      if (file.size > 2e6) throw new Error('size');
      importState(await file.text());
      toast(tr('Деректер қалпына келтірілді', 'Данные восстановлены'));
      refresh();
    } catch {
      toast(tr('Бұл файл жарамайды', 'Этот файл не подходит'));
    }
  } });
  return h('div', { class: 'buttons' },
    h('button', { type: 'button', class: 'btn quiet', click: () => download(`quran-${today()}.json`, 'application/json', exportState()) }, tr('Файлға сақтау', 'Сохранить в файл')),
    h('button', { type: 'button', class: 'btn quiet', click: () => input.click() }, tr('Файлдан қалпына келтіру', 'Восстановить из файла')), input);
}

export default async function settings({ refresh }) {
  const title = desktop.matches ? tr('Баптаулар', 'Настройки') : tr('Мәзір', 'Ещё');
  const change = (patch) => {
    save(patch);
    refresh();
  };
  return {
    title,
    node: h('div', { class: 'stack' },
      h('header', { class: 'page-head' }, h('h1', {}, title)),
      tiles(),
      h('div', { class: 'settings' },
        h('div', { class: 'stack' },
          section(tr('Жалпы', 'Общие'),
            part(tr('Тіл', 'Язык'), segmented(tr('Тіл', 'Язык'), [['kk', 'Қазақша'], ['ru', 'Русский']], state.lang, (lang) => change({ lang }))),
            part(tr('Экран режимі', 'Тема'), segmented(tr('Экран режимі', 'Тема'), [['light', tr('Жарық', 'Светлая')], ['dark', tr('Қараңғы', 'Тёмная')]], state.theme, (theme) => change({ theme }))),
            part(tr('Намаз уақытының қаласы', 'Город для времени намаза'),
              h('button', { type: 'button', class: 'row boxed', click: () => choosePlace(refresh) }, icon('pin'), h('span', { class: 'row-text' }, state.place?.name || tr('Қала таңдалмаған', 'Город не выбран')), icon('chevron'))),
            state.place?.kind === 'world' && part(tr('Екінті уақыты', 'Время Асра'), segmented(tr('Екінті уақыты', 'Время Асра'), [[1, tr('Ханафи', 'Ханафитский')], [0, tr('Шафиғи', 'Шафиитский')]], state.asr, (asr) => change({ asr })))),
          canInstall() && section(tr('Қолданба ретінде орнату', 'Установить как приложение'),
            h('p', { class: 'muted' }, tr('Экранда белгіше пайда болады, интернетсіз де ашылады.', 'Появится значок на экране, откроется и без интернета.')),
            h('button', { type: 'button', class: 'btn', click: install }, icon('download'), tr('Орнату', 'Установить'))),
          section(tr('Интернетсіз оқу', 'Чтение без интернета'), h('p', { class: 'muted' }, tr('Мәтін мен екі тілдегі аударма, шамамен 2 МБ. Аудиоға интернет керек.', 'Текст и оба перевода, около 2 МБ. Для аудио нужен интернет.')), offline()),
          section(tr('Деректерім', 'Мои данные'), h('p', { class: 'muted' }, tr('Бетбелгілер мен белгілер тек осы құрылғыда сақталады. Телефон ауыстырсаңыз, файлға сақтап алыңыз.', 'Закладки и отметки хранятся только на этом устройстве. При смене телефона сохраните их в файл.')), backup(refresh))),
        h('div', { class: 'stack' }, section(tr('Оқу', 'Чтение'), displaySettings(() => {})())),
        h('div', { class: 'stack' }, section(tr('Қари', 'Чтец'), reciterList(refresh)),
          section(tr('Дереккөздер', 'Источники'),
            facts([
              [tr('Арабша мәтін', 'Арабский текст'), 'Tanzil, AlQuran Cloud'],
              [tr('Қазақша аударма', 'Казахский перевод'), 'Халифа Алтай, QuranEnc.com'],
              [tr('Орысша аударма', 'Русский перевод'), 'Эльмир Кулиев'],
              [tr('Алланың 99 есімі', '99 имён Аллаха'), 'asyldin.kz, Wikimedia Commons'],
              [tr('Намаз, Қазақстан', 'Намаз, Казахстан'), tr('ҚМДБ, muftyat.kz', 'ДУМК, muftyat.kz')],
              [tr('Намаз, басқа елдер', 'Намаз, другие страны'), 'AlAdhan'],
              [tr('Қала іздеу', 'Поиск городов'), 'Open-Meteo'],
            ]),
            h('p', { class: 'muted' }, tr('Аударма мәтіні дереккөздегідей, өзгертусіз берілген.', 'Тексты переводов приведены как в источнике, без изменений.')))))),
  };
}
