import { toast } from './dom.js';
import { tr } from './i18n.js';

let offer = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isApple = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  offer = e;
});
addEventListener('appinstalled', () => {
  offer = null;
});

export const canInstall = () => !standalone() && (Boolean(offer) || isApple());

export async function install() {
  if (offer) {
    await offer.prompt();
    offer = null;
    return;
  }
  toast(tr('Safari: «Бөлісу» → «Басты экранға қосу»', 'Safari: «Поделиться» → «На экран "Домой"»'));
}
