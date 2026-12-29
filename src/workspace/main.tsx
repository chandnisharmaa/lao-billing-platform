import '../styles/fonts';
import '../styles/tokens.css';
import '../styles/base.css';
import './workspace.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { store } from '../persistence/store';
import { App } from './App';
import { ErrorBoundary } from './ErrorBoundary';

void store.load();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
