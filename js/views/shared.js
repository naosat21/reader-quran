import { h, icon, iconButton, link, openSheet, toast } from '../dom.js';
import { openCard } from '../card.js';
import { desktop } from '../chrome.js';
import { index, pageOf, refTitle } from '../data.js';
import { tr, weekday, weekdayShort } from '../i18n.js';
import { today } from '../prayer.js';
import { current, play, playPause } from '../player.js';
import { save, state, toggleBookmark } from '../store.js';

export const dayName = (date) => [h('span', { class: 'wide' }, weekday(date)), h('span', { class: 'narrow' }, weekdayShort(date))];

const shareText = (ayah) => `${ayah.ar}\n\n${ayah.text}\n\n${refTitle(ayah.s, ayah.a)}. ${tr('Аударма: Халифа Алтай', 'Перевод: Эльмир Кулиев')}`;
const shareUrl = (ayah) => `${location.origin}${location.pathname}#/quran/${ayah.s}/${ayah.a}`;

export async function copyAyah(ayah) {
  try {
    await navigator.clipboard.writeText(`${shareText(ayah)}\n${shareUrl(ayah)}`);
    toast(tr('Аят көшірілді', 'Аят скопирован'));
  } catch {
    toast(tr('Көшіру мүмкін болмады', 'Не удалось скопировать'));
  }
}

async function share(ayah) {
  if (!navigator.share) {
    await copyAyah(ayah);
    return;
  }
  try {
    await navigator.share({ text: shareText(ayah), url: shareUrl(ayah) });
  } catch (error) {
    if (error.name !== 'AbortError') toast(tr('Бөлісу мүмкін болмады', 'Не удалось поделиться'));
  }
}

export function flipBookmark(ref) {
  const added = toggleBookmark(ref);
  toast(added ? tr('Бетбелгіге қосылды', 'Добавлено в закладки') : tr('Бетбелгіден алынды', 'Убрано из закладок'));
}

function flipHifz(ref) {
  const hifz = { ...state.hifz };
  const on = Boolean(hifz[ref]);
  if (on) delete hifz[ref];
  else hifz[ref] = { level: 0, due: today() };
  save({ hifz });
  toast(on ? tr('Жаттаудан алынды', 'Убрано из заучивания') : tr('Жаттауға қосылды', 'Добавлено в заучивание'));
}

export function openAyah(ayah, { changed = () => {}, page = false, event = null } = {}) {
  const at = event && desktop.matches ? { x: event.clientX, y: event.clientY } : null;
  const ref = `${ayah.s}:${ayah.a}`;
  openSheet(refTitle(ayah.s, ayah.a), tr('Жабу', 'Закрыть'), (close) => {
    const act = (action, keepOpen) => () => {
      if (!keepOpen) close();
      action();
      changed();
    };
    const item = (name, label, action, props) => h('button', { type: 'button', class: 'action', click: act(action), ...props }, icon(name), h('span', {}, label));
    const saved = state.bookmarks.includes(ref);
    const learning = Boolean(state.hifz[ref]);
    return h('div', { class: 'stack' },
      page && h('p', { class: 'translation' }, ayah.text),
      h('div', { class: 'action-grid' },
        item('play', tr('Осы жерден тыңдау', 'Слушать отсюда'), () => play(ayah.s, ayah.a)),
        item('repeat', tr('Тек осы аят', 'Только этот аят'), () => play(ayah.s, ayah.a, ayah.a)),
        item(saved ? 'bookmark-on' : 'bookmark', saved ? tr('Бетбелгіден алу', 'Убрать закладку') : tr('Бетбелгі', 'В закладки'), () => flipBookmark(ref), { 'aria-pressed': String(saved) }),
        item('layers', learning ? tr('Жаттаудан алу', 'Не заучивать') : tr('Жаттау', 'Заучивать'), () => flipHifz(ref), { 'aria-pressed': String(learning) }),
        item('image', tr('Сурет жасау', 'Картинка'), () => openCard(ayah)),
        item('copy', tr('Көшіру', 'Скопировать'), () => copyAyah(ayah)),
        item('share', tr('Бөлісу', 'Поделиться'), () => share(ayah)),
        page
          ? link(`#/quran/${ayah.s}/${ayah.a}`, { class: 'action' }, icon('book'), h('span', {}, tr('Аудармамен ашу', 'Открыть с переводом')))
          : link(`#/page/${pageOf(ayah.s, ayah.a)}`, { class: 'action' }, icon('page'), h('span', {}, tr('Мұсхафта ашу', 'Открыть в мусхафе')))));
  }, { at });
}

function bookmarkButton(ref, changed) {
  const wrap = h('span', { class: 'slot' });
  const draw = () => {
    const on = state.bookmarks.includes(ref);
    wrap.replaceChildren(iconButton(on ? 'bookmark-on' : 'bookmark', on ? tr('Бетбелгіден алу', 'Убрать из закладок') : tr('Бетбелгіге қосу', 'В закладки'), () => {
      flipBookmark(ref);
      draw();
      changed();
    }, { 'aria-pressed': String(on) }));
  };
  draw();
  return wrap;
}

export const ayahActions = (ayah, changed = () => {}) =>
  h('span', { class: 'action-group' },
    iconButton('play', tr('Тыңдау', 'Слушать'), () => {
      const now = current();
      if (now.s === ayah.s && now.a === ayah.a) playPause();
      else play(ayah.s, ayah.a, ayah.a);
    }),
    bookmarkButton(`${ayah.s}:${ayah.a}`, changed),
    iconButton('more', tr('Тағы әрекеттер', 'Другие действия'), (event) => openAyah(ayah, { changed, event })));

export function openJump(s, choose) {
  openSheet(tr('Аятқа өту', 'Перейти к аяту'), tr('Жабу', 'Закрыть'), (close) => h('div', { class: 'stack' },
    link('#/quran', { class: 'btn quiet' }, icon('book'), tr('Басқа сүре таңдау', 'Выбрать другую суру')),
    h('div', { class: 'number-grid' }, Array.from({ length: index.surahs[s - 1].count }, (_, i) =>
      h('button', { type: 'button', click: () => {
        close();
        choose(i + 1);
      } }, i + 1)))), { className: 'tall' });
}
