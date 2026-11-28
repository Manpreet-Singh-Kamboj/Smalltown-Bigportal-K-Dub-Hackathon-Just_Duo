import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ModuleProvider, SessionProvider } from '@web-platform';
import { App } from './App';
import '@fontsource-variable/plus-jakarta-sans';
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
