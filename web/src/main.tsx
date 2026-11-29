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
