import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ModuleProvider, SessionProvider, ThemeProvider } from '@web-platform';
import { App } from './App';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource/macondo';
import '@fontsource/delius-swash-caps';
import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import '@fontsource/overpass-mono/400.css';
import '@fontsource/overpass-mono/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/700.css';
import './styles.css';
import { startNativeApp } from './platform/native';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <SessionProvider>
        <ThemeProvider>
          <ModuleProvider>
            <App />
          </ModuleProvider>
        </ThemeProvider>
      </SessionProvider>
    </BrowserRouter>
  </React.StrictMode>,
);

// Inside the iOS / Android app: back button and status bar. Does nothing on the website.
startNativeApp();

// Offline support only in the built site, never in dev (it would serve stale files while coding).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
