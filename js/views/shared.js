import { h, iconButton, toast } from '../dom.js';
import { refTitle } from '../data.js';
import { tr } from '../i18n.js';
import { current, play, playPause } from '../player.js';
import { state, toggleBookmark } from '../store.js';

const source = () => tr('Аударма: Халифа Алтай', 'Перевод: Эльмир Кулиев');

export async function shareAyah(ayah) {
  const url = `${location.origin}${location.pathname}#/quran/${ayah.s}/${ayah.a}`;
  const text = `${ayah.ar}\n\n${ayah.text}\n\n${refTitle(ayah.s, ayah.a)}. ${source()}`;
  try {
    if (navigator.share) await navigator.share({ text, url });
    else {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      toast(tr('Аят көшірілді', 'Аят скопирован'));
    }
  } catch (error) {
    if (error.name !== 'AbortError') toast(tr('Бөлісу мүмкін болмады', 'Не удалось поделиться'));
  }
}

export function bookmarkButton(ref, changed = () => {}) {
  const wrap = h('span', { class: 'slot' });
  const draw = () => {
    const on = state.bookmarks.includes(ref);
    wrap.replaceChildren(iconButton(on ? 'bookmark-on' : 'bookmark',
      on ? tr('Бетбелгіден алып тастау', 'Убрать из закладок') : tr('Бетбелгіге қосу', 'В закладки'), () => {
        const added = toggleBookmark(ref);
        toast(added ? tr('Бетбелгіге қосылды', 'Добавлено в закладки') : tr('Бетбелгіден алынды', 'Убрано из закладок'));
        draw();
        changed(added);
      }, { 'aria-pressed': String(on) }));
  };
  draw();
  return wrap;
}

export const ayahActions = (ayah, changed) =>
  h('span', { class: 'action-group' },
    iconButton('play', tr('Тыңдау', 'Слушать'), () => {
      const now = current();
      if (now.s === ayah.s && now.a === ayah.a) playPause();
      else play(ayah.s, ayah.a, ayah.a);
    }),
    bookmarkButton(`${ayah.s}:${ayah.a}`, changed),
    iconButton('share', tr('Бөлісу', 'Поделиться'), () => shareAyah(ayah)));
