import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { RespostaSituacao } from '../../shared/contrato';
import type { Lingua } from '../../shared/mensagens';

/** Página provisória: só mostra que as telas e o servidor estão conversando. As telas de verdade entram no lugar dela. */
const TEXTOS = {
  pt: {
    titulo: 'Site dos treinos',
    olhando: 'Falando com o servidor…',
    fora: 'O servidor não respondeu.',
    configurar: 'O servidor está no ar, mas falta preencher as variáveis secretas.',
    instalar: 'O servidor está no ar. Falta criar o primeiro administrador.',
    pronto: 'O servidor está no ar e já tem administrador. As telas vêm a seguir.',
    trocar: 'English',
  },
  en: {
    titulo: 'Scrims site',
    olhando: 'Talking to the server…',
    fora: 'The server did not answer.',
    configurar: 'The server is up, but the secret variables are not filled in.',
    instalar: 'The server is up. The first administrator has not been created yet.',
    pronto: 'The server is up and has an administrator. The screens come next.',
    trocar: 'Português',
  },
} as const;

function Provisoria() {
  const [lingua, setLingua] = useState<Lingua>('pt');
  const [situacao, setSituacao] = useState<RespostaSituacao | 'olhando' | 'fora'>('olhando');
  useEffect(() => {
    fetch('/api/situacao')
      .then(async (r) => setSituacao(r.ok ? ((await r.json()) as RespostaSituacao) : 'fora'))
      .catch(() => setSituacao('fora'));
  }, []);
  const t = TEXTOS[lingua];
  const texto = typeof situacao === 'string' ? t[situacao] : !situacao.configurado ? t.configurar : situacao.instalado ? t.pronto : t.instalar;
  return (
    <main lang={lingua}>
      <h1>{t.titulo}</h1>
      <p role="status">{texto}</p>
      <button type="button" onClick={() => setLingua(lingua === 'pt' ? 'en' : 'pt')}>
        {t.trocar}
      </button>
    </main>
  );
}

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Provisoria />
  </StrictMode>,
);
