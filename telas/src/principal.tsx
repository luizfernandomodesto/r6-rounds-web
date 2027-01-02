import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './estilo/fontes.css';
import './estilo/tokens.css';
import './estilo/mix.css';
import './estilo/ajustes.css';
import './estilo/home.css';
import './estilo/goals.css';
import './estilo/stats.css';
import './estilo/escuro.css';
import { App } from './App';
import { acertarTema } from './nucleo/tema';

acertarTema();
const raiz = document.getElementById('raiz');
if (raiz) {
  createRoot(raiz).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
