import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';

/**
 * The only file that talks to the iOS / Android shell (Capacitor). On the normal website none of
 * this runs. The rest of the app just asks isNativeApp().
 */
export const isNativeApp = () => Capacitor.isNativePlatform();
/** 'ios' or 'android' inside the app, 'web' in a browser. */
export const nativePlatform = () => Capacitor.getPlatform() as 'ios' | 'android' | 'web';

export function startNativeApp() {
  if (!isNativeApp()) return;
  document.documentElement.classList.add('native-app');

  // Android's back button goes back a page, like in a browser, and closes the app on the first page.
  void App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back();
    else void App.exitApp();
  });

  // Android: Fergie green behind the clock and battery, with light icons.
  // iOS: the page's cream background shows there, so the icons stay dark.
  if (Capacitor.getPlatform() === 'android') {
    void StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    void StatusBar.setBackgroundColor({ color: '#1f5a43' }).catch(() => {});
  } else {
    void StatusBar.setStyle({ style: Style.Light }).catch(() => {});
  }
}
