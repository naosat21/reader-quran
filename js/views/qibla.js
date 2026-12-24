import { empty, facts, h, icon, svg } from '../dom.js';
import { loadMagnetic } from '../data.js';
import { tr } from '../i18n.js';
import { declination } from '../magnetic.js';
import { distance } from '../prayer.js';
import { state } from '../store.js';
import { choosePlace, placeButton } from './place.js';

export const KAABA = { lat: 21.4225, lng: 39.8262 };
const RAD = Math.PI / 180;
const TILT = 45;
const ROUGH = 20;
const wrap = (degrees) => ((degrees % 360) + 360) % 360;

export function bearing(from) {
  const dLng = (KAABA.lng - from.lng) * RAD;
  const y = Math.sin(dLng) * Math.cos(KAABA.lat * RAD);
  const x = Math.cos(from.lat * RAD) * Math.sin(KAABA.lat * RAD) - Math.sin(from.lat * RAD) * Math.cos(KAABA.lat * RAD) * Math.cos(dLng);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}

const SIDES = [['солтүстік', 'север'], ['солтүстік-шығыс', 'северо-восток'], ['шығыс', 'восток'], ['оңтүстік-шығыс', 'юго-восток'], ['оңтүстік', 'юг'], ['оңтүстік-батыс', 'юго-запад'], ['батыс', 'запад'], ['солтүстік-батыс', 'северо-запад']];
const sideName = (angle) => tr(...SIDES[Math.round(angle / 45) % 8]);

export default async function qibla({ refresh }) {
  const title = tr('Құбыла', 'Кибла');
  const head = h('header', { class: 'page-head split' }, h('h1', {}, title), state.place && placeButton(state.place, refresh));
  if (!state.place) {
    return { title, node: h('div', { class: 'stack' }, head, empty('compass', tr('Қаланы таңдаңыз', 'Выберите город'), tr('Бағыт тұрған жеріңіз бойынша есептеледі.', 'Направление считается от вашего места.'),
      h('button', { type: 'button', class: 'btn', click: () => choosePlace(refresh) }, tr('Қаланы таңдау', 'Выбрать город')))) };
  }
  const from = { lat: +state.place.lat, lng: +state.place.lng };
  const angle = bearing(from);
  const now = new Date();
  const model = await loadMagnetic().catch(() => null);
  const shift = model ? declination(from, model, now.getUTCFullYear() + now.getUTCMonth() / 12) : 0;
  const magnetic = Math.round(wrap(angle - shift)) % 360;
  const sides = tr(['С', 'Ш', 'О', 'Б'], ['С', 'В', 'Ю', 'З']);
  const ticks = Array.from({ length: 72 }, (_, i) => svg('line', { x1: 150, y1: 14, x2: 150, y2: i % 18 ? 22 : 30, transform: `rotate(${i * 5} 150 150)`, class: i % 18 ? 'tick' : 'tick main' }));
  const dial = svg('g', { class: 'dial' },
    ticks,
    sides.map((side, i) => {
      const a = i * 90 * RAD;
      return svg('text', { x: 150 + 104 * Math.sin(a), y: 150 - 104 * Math.cos(a), class: i ? 'mark-side' : 'mark-side north' }, side);
    }),
    svg('g', { transform: `rotate(${angle} 150 150)` },
      svg('path', { d: 'M150 52 L163 150 L150 140 L137 150 Z', class: 'needle' }),
      svg('rect', { x: 139, y: 26, width: 22, height: 22, rx: 3, class: 'kaaba' }),
      svg('path', { d: 'M139 33 H161', class: 'kaaba-band' })));
  const status = h('p', { class: 'counter-hint', role: 'status' }, tr('Телефоныңызда компасты қосыңыз немесе бағытты солтүстіктен өлшеңіз.', 'Включите компас на телефоне или отмерьте угол от севера.'));
  let shown = 0;
  let active = false;
  let heard = false;

  const turn = (heading, hint) => {
    const delta = ((-heading - shown) % 360 + 540) % 360 - 180;
    shown += delta;
    dial.style.transform = `rotate(${shown}deg)`;
    const off = Math.abs(((angle - heading) % 360 + 540) % 360 - 180);
    const aligned = off < 4 && !hint;
    if (aligned && !active) navigator.vibrate?.(40);
    active = aligned;
    compass.classList.toggle('aligned', aligned);
    status.textContent = hint || (aligned ? tr('Дәл құбылаға қарап тұрсыз', 'Вы смотрите точно на киблу') : tr('Телефонды жазық ұстап, жебе жоғары қарағанша бұрылыңыз', 'Держите телефон ровно и поворачивайтесь, пока стрелка не укажет вверх'));
  };
  const listen = (e) => {
    const apple = Number.isFinite(e.webkitCompassHeading);
    if (!apple && !(e.absolute && Number.isFinite(e.alpha))) return;
    heard = true;
    const unsure = apple && (e.webkitCompassAccuracy < 0 || e.webkitCompassAccuracy > ROUGH);
    const tilted = Math.abs(e.beta) > TILT || Math.abs(e.gamma) > TILT;
    const hint = tilted ? tr('Телефонды жазық ұстаңыз, әйтпесе бағыт қате көрсетіледі', 'Держите телефон ровно, иначе направление будет неверным')
      : unsure && tr('Компас дәл емес: телефонды ауада сегіздік сызып айналдырыңыз', 'Компас неточен: поводите телефоном в воздухе восьмёркой');
    turn(wrap((apple ? e.webkitCompassHeading : -e.alpha) + (screen.orientation?.angle ?? window.orientation ?? 0) + shift), hint);
  };
  const eventName = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
  const enable = async () => {
    try {
      const ask = window.DeviceOrientationEvent?.requestPermission;
      if (ask && (await ask.call(DeviceOrientationEvent)) !== 'granted') throw new Error('denied');
      addEventListener(eventName, listen);
      setTimeout(() => {
        if (!heard) status.textContent = tr('Бұл құрылғыда компас табылмады. Бағытты солтүстіктен өлшеңіз.', 'Компас на этом устройстве не найден. Отмерьте угол от севера.');
      }, 2500);
    } catch {
      status.textContent = tr('Компасқа рұқсат берілмеді.', 'Нет доступа к компасу.');
    }
  };
  const compass = h('div', { class: 'compass' }, svg('svg', { viewBox: '0 0 300 300', role: 'img', 'aria-label': tr(`Құбыла солтүстіктен ${Math.round(angle)} градус`, `Кибла: ${Math.round(angle)} градусов от севера`) },
    svg('circle', { cx: 150, cy: 150, r: 142, class: 'dial-face' }), dial, svg('path', { d: 'M150 2 l7 -0 l-7 11 l-7 -11 z', class: 'pointer' })));
  return {
    title,
    node: h('div', { class: 'stack' }, head, h('div', { class: 'two' },
      h('section', { class: 'hero panel qibla-panel', 'data-sky': 'day' }, compass,
        h('p', { class: 'angle' }, `${Math.round(angle)}°`), status,
        h('div', { class: 'panel-buttons' }, h('button', { type: 'button', class: 'btn light', click: enable }, icon('compass'), tr('Компасты қосу', 'Включить компас')))),
      h('div', { class: 'stack side' },
        h('section', { class: 'card stack' }, h('h2', {}, tr('Құбыла бағыты', 'Направление киблы')),
          facts([[tr('Қала', 'Город'), state.place.name], [tr('Бағыты', 'Сторона света'), sideName(angle)], [tr('Солтүстіктен', 'От севера'), tr(`${Math.round(angle)}°, сағат тілі бағытымен`, `${Math.round(angle)}° по часовой`)], model && [tr('Магнитті компаспен', 'По магнитному компасу'), `${magnetic}°`], [tr('Қағбаға дейін', 'До Каабы'), `${Math.round(distance(from, KAABA))}\u00a0км`]].filter(Boolean)),
          h('p', { class: 'muted' }, tr('Сайттағы компас магнит ауытқуын өзі түзетеді. Қолдағы кәдімгі компаспен өлшесеңіз, магнитті бұрышты алыңыз.', 'Компас на сайте сам учитывает магнитное склонение. Для обычного компаса берите магнитный угол.'))),
        h('section', { class: 'card stack' }, h('h2', {}, tr('Қалай анықтау керек', 'Как определить')),
          h('ol', { class: 'guide' }, [
            tr('Телефонды жазық ұстаңыз.', 'Держите телефон ровно, экраном вверх.'),
            tr('Компасты қосып, рұқсат беріңіз.', 'Включите компас и дайте разрешение.'),
            tr('Жебе жоғары қарағанша бұрылыңыз.', 'Поворачивайтесь, пока стрелка не укажет вверх.'),
          ].map((step) => h('li', {}, step))),
          h('p', { class: 'notice' }, tr('Металл мен магнит жанында компас қателесуі мүмкін.', 'Рядом с металлом и магнитами компас может ошибаться.')))))),
    destroy: () => removeEventListener(eventName, listen),
  };
}
