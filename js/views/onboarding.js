import { h, icon, ornament, segmented } from '../dom.js';
import { getAyah } from '../data.js';
import { tr } from '../i18n.js';
import { save, state } from '../store.js';
import { choosePlace } from './place.js';

export async function onboard(changed) {
  const ayah = await getAyah('94:5');
  const dialog = h('dialog', { class: 'onboarding' });
  let step = 0;
  const finish = () => {
    save({ onboarded: true });
    dialog.close();
    changed();
  };
  const set = (patch) => {
    save(patch);
    document.documentElement.lang = state.lang;
    document.documentElement.dataset.theme = state.theme;
    document.documentElement.dataset.size = state.size;
    draw();
  };
  const steps = [
    () => [
      h('img', { src: 'icons/icon-192.png', width: 96, height: 96, alt: '' }),
      h('h1', {}, tr('Құран Кәрім', 'Священный Коран')),
      ornament(),
      h('p', { class: 'muted' }, tr('Тілді таңдаңыз. Кейін «Тағы» бөлімінен өзгертуге болады.', 'Выберите язык. Его можно сменить в разделе «Ещё».')),
      segmented('Тіл / Язык', [['kk', 'Қазақша'], ['ru', 'Русский']], state.lang, (lang) => set({ lang })),
      segmented(tr('Тақырып', 'Тема'), [['light', tr('Ашық', 'Светлая')], ['dark', tr('Қараңғы', 'Тёмная')]], state.theme, (theme) => set({ theme })),
    ],
    () => [
      icon('pin'),
      h('h1', {}, tr('Қалаңыз қай жер?', 'Где вы находитесь?')),
      h('p', { class: 'muted' }, tr('Намаз, ораза уақыты мен құбыла осы бойынша есептеледі. Орныңыз тек осы құрылғыда сақталады.', 'По городу считаются время намаза, оразы и кибла. Место хранится только на этом устройстве.')),
      h('button', { type: 'button', class: `btn${state.place ? ' quiet' : ''}`, click: () => choosePlace(draw) }, icon('pin'), state.place ? state.place.name : tr('Қаланы таңдау', 'Выбрать город')),
    ],
    () => [
      h('h1', {}, tr('Мәтін өлшемі ыңғайлы ма?', 'Удобен ли размер текста?')),
      h('div', { class: 'card preview' }, h('p', { class: 'arabic', lang: 'ar', dir: 'rtl' }, ayah.ar), h('p', { class: 'translation' }, state.lang === 'ru' ? ayah.ru : ayah.kk)),
      segmented(tr('Мәтін өлшемі', 'Размер текста'), [0, 1, 2, 3, 4].map((n) => [n, String(n + 1)]), state.size, (size) => set({ size })),
    ],
  ];
  function draw() {
    const last = step === steps.length - 1;
    dialog.setAttribute('aria-label', tr('Бастапқы баптау', 'Первая настройка'));
    dialog.replaceChildren(
      h('div', { class: 'dots', role: 'img', 'aria-label': `${step + 1} / ${steps.length}` }, steps.map((_, i) => h('span', { class: i === step && 'on' }))),
      h('div', { class: 'onboarding-body' }, steps[step]()),
      h('div', { class: 'onboarding-foot' },
        h('button', { type: 'button', class: 'btn', click: () => {
          if (last) finish();
          else {
            step += 1;
            draw();
          }
        } }, last ? tr('Бастау', 'Начать') : step === 1 && !state.place ? tr('Кейін таңдаймын', 'Выберу позже') : tr('Әрі қарай', 'Далее')),
        step > 0 && h('button', { type: 'button', class: 'btn plain', click: () => {
          step -= 1;
          draw();
        } }, tr('Артқа', 'Назад'))));
  }
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    finish();
  });
  dialog.addEventListener('close', () => dialog.remove());
  draw();
  document.body.append(dialog);
  dialog.showModal();
}
