import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import {prepareWorld} from './data';
import './design/terminal.css';
import './tools.css';
import './han.css';
const root = document.getElementById('root');
if (!root) throw new Error('Missing app mount');
void prepareWorld().then(()=>{
  createRoot(root).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}).catch(()=>{
  // An error must not turn a half-initialized simulation into a usable wallet.
  // Leave the actual startup area accessible and offer a retry, with no
  // fabricated prices, clients, or transaction counts.
  const status=document.getElementById('pulse-startup');
  if(status){
    const message=document.createElement('p');message.textContent='Не удалось подготовить рынок. Market preparation failed.';
    const retry=document.createElement('button');retry.type='button';retry.textContent='Повторить / Reload';retry.addEventListener('click',()=>location.reload());
    status.replaceChildren(message,retry);status.setAttribute('role','alert');
  }
});
