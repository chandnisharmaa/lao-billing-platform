import '../styles/fonts';
import '../styles/tokens.css';
import '../styles/base.css';
import './marketing.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerOffline } from '../offline';
import { MarketingPage } from './MarketingPage';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MarketingPage />
  </StrictMode>,
);

registerOffline('./sw.js');
