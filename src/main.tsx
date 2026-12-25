import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';
import './components/public-editorial.css';
import './components/contact-page.css';

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root element #root was not found.');
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>
);

import './components/editorial-layout.css';
import './components/public-mymind.css';
import './components/lucid-glass.css';
import './components/landing-atmosphere.css';
