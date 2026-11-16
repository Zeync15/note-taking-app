/// <reference types="vite-plugin-pwa/client" />
// Keeps the installed app on the latest version. The service worker caches the app so it opens
// offline; a new version downloads in the background and waits. As soon as one is waiting (and no
// save is still pending, so nothing typed or drawn is lost) the app switches to it and reloads,
// instead of waiting for the app to be swiped away. A home-screen app is often resumed rather than
// reopened, so it also looks for a new version each time it comes back to the screen.
import { registerSW } from 'virtual:pwa-register';
import { flushAll, hasPendingSaves } from './save';

export function keepUpToDate() {
  if (!('serviceWorker' in navigator)) return;
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      flushAll();
      const go = () => (hasPendingSaves() ? setTimeout(go, 500) : void updateSW(true));
      go();
    },
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void reg.update();
      });
    },
  });
}
