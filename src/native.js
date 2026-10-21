import { Capacitor } from '@capacitor/core';

/** True inside the Android app (Capacitor WebView); false in a normal browser. */
export const isNative = () => Capacitor.isNativePlatform();

/**
 * Android wiring: the system Back button and leaving the app. Loaded only inside the Capacitor shell, so the web build never
 * pulls in the app plugin.
 *
 * Backgrounding: the round is paused (the page also pauses on visibilitychange, which a WebView does not always fire) and the audio
 * clock is frozen; coming back resumes the audio context. A paused round stays paused until the child resumes it.
 *
 * Back, in order: close an open dialog (a pause dialog resumes), pause a running round, go back one menu screen,
 * and only on the title screen leave the app.
 */
export async function setupNative(app) {
  if (!isNative()) return;
  const { App } = await import('@capacitor/app');
  App.addListener('appStateChange', ({ isActive }) => {
    if (!isActive) { app.session?.pause(true); app.audio.suspend(); } else app.audio.unlock();
  });
  App.addListener('backButton', () => {
    const dialog = document.querySelector('#dialogs .backdrop');
    if (dialog) {
      // Dialogs close on Escape (capture listener in ui/dialogs.js); one that cannot be dismissed stays open.
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      return;
    }
    const session = app.session;
    if (session && (session.state.is('playing') || session.state.is('countdown'))) { session.pause(false); return; }
    if (session) { app.exit('menu'); return; }
    if (app.currentScreen !== 'title') { app.back(); return; }
    App.exitApp();
  });
}
