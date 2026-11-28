import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ModuleProvider, SessionProvider } from '@web-platform';
import { App } from './App';
import '@fontsource/bitter/600.css';
import '@fontsource/bitter/700.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <SessionProvider>
        <ModuleProvider>
          <App />
        </ModuleProvider>
      </SessionProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
