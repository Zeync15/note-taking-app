import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { keepUpToDate } from './lib/update';

if (navigator.storage?.persist) void navigator.storage.persist();
keepUpToDate();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
