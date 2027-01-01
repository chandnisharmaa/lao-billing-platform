import '../styles/fonts';
import '../styles/tokens.css';
import '../styles/base.css';
import './workspace.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerOffline } from '../offline';
import { store } from '../persistence/store';
import { App } from './App';
import { ErrorBoundary } from './ErrorBoundary';
import { watchInstall } from './install';

void store.load();
watchInstall();
registerOffline('../sw.js');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
