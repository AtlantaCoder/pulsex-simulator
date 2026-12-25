import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './design/terminal.css';
import './tools.css';
import './han.css';
const root = document.getElementById('root');
if (!root) throw new Error('Missing app mount');
createRoot(root).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
