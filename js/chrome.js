import { h, iconButton, toast } from './dom.js';
import { tr } from './i18n.js';

const IDLE = 5 * 60000;
const EVENTS = ['scroll', 'pointerdown', 'keydown'];

export const desktop = matchMedia('(min-width: 1000px)');
const setChrome = (visible) => document.body.classList.toggle('chrome-hidden', !visible);
export const isFocused = () => document.body.classList.contains('focus');
export const showChrome = (visible) => setChrome(visible || (desktop.matches && !isFocused()));

export function setFocus(on) {
  document.body.classList.toggle('focus', on);
  if (!on) setChrome(true);
}

export function focusSwitch(change = () => {}) {
  const slot = h('span', { class: 'slot wide-only' });
  const draw = () => slot.replaceChildren(iconButton(isFocused() ? 'shrink' : 'expand', isFocused() ? tr('Мәзірді қайтару (Esc)', 'Вернуть меню (Esc)') : tr('Тек мәтін (F)', 'Только текст (F)'), () => flip()));
  const flip = (on = !isFocused()) => {
    setFocus(on);
    draw();
    change();
    if (on) toast(tr('Мәзірді қайтару үшін Esc басыңыз', 'Чтобы вернуть меню, нажмите Esc'));
  };
  const keys = (e) => {
    if (!desktop.matches || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || e.target.closest('input, textarea')) return;
    if (e.code === 'KeyF') flip();
    else if (e.key === 'Escape' && isFocused()) flip(false);
  };
  addEventListener('keydown', keys);
  draw();
  return { slot, stop: () => removeEventListener('keydown', keys) };
}

export function autoHide() {
  let last = scrollY;
  const onScroll = () => {
    const delta = scrollY - last;
    if (Math.abs(delta) < 10) return;
    setChrome(delta < 0 || scrollY < 160);
    last = scrollY;
  };
  const onFocus = (e) => e.target.matches(':focus-visible') && showChrome(true);
  addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('focusin', onFocus);
  return () => {
    removeEventListener('scroll', onScroll);
    document.removeEventListener('focusin', onFocus);
    showChrome(true);
  };
}

export function keepAwake(idle = IDLE) {
  if (!('wakeLock' in navigator)) return () => {};
  let lock = null;
  let active = true;
  let pending = false;
  let timer;
  const release = () => {
    lock?.release().catch(() => {});
    lock = null;
  };
  const acquire = async () => {
    clearTimeout(timer);
    if (idle) timer = setTimeout(release, idle);
    if (lock || pending || document.hidden) return;
    pending = true;
    try {
      const next = await navigator.wakeLock.request('screen');
      if (active) {
        lock = next;
        next.addEventListener('release', () => {
          if (lock === next) lock = null;
        });
      } else next.release().catch(() => {});
    } catch {
      lock = null;
    }
    pending = false;
  };
  EVENTS.forEach((name) => addEventListener(name, acquire, { passive: true }));
  document.addEventListener('visibilitychange', acquire);
  acquire();
  return () => {
    active = false;
    clearTimeout(timer);
    release();
    EVENTS.forEach((name) => removeEventListener(name, acquire));
    document.removeEventListener('visibilitychange', acquire);
  };
}
