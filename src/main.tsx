import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { startSessionClock } from './utils/session';

// Runs before any game reads its saved state, so an expired session starts fresh.
startSessionClock();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
