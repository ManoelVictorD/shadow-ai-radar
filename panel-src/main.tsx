import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Elemento #root não encontrado no HTML do painel.');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
