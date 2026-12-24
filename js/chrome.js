const IDLE = 5 * 60000;
const EVENTS = ['scroll', 'pointerdown', 'keydown'];

export const desktop = matchMedia('(min-width: 1000px)');
export const showChrome = (visible) => document.body.classList.toggle('chrome-hidden', !visible && !desktop.matches);

export function autoHide() {
  let last = scrollY;
  const onScroll = () => {
    const delta = scrollY - last;
    if (Math.abs(delta) < 10) return;
    showChrome(delta < 0 || scrollY < 160);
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

export function keepAwake() {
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
    timer = setTimeout(release, IDLE);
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
