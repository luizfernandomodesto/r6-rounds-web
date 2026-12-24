import { useId } from 'react';
import { corDe } from './iniciais';
import { fotoDoJogador } from './jogadores';

/** As cores dos avatares, na mesma ordem das classes av-0..av-4. */
const CORES = ['#7C3AED', '#C2540A', '#C01872', '#0E7490', '#08805A'];

/** A foto do jogador; sem foto, o desenho. Decorativo (o nome vem ao lado). */
export function Retrato({ nome, indice }: { nome: string; indice: number }) {
  const foto = fotoDoJogador(nome, true);
  return foto ? <img className="retrato" src={foto} alt="" width={136} height={160} decoding="async" /> : <Desenho nome={nome} indice={indice} />;
}

/** Um busto com fone na cor do jogador. */
function Desenho({ nome, indice }: { nome: string; indice: number }) {
  const id = `rt${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const cor = CORES[corDe(nome, indice)]!;
  return (
    <svg className="retrato" viewBox="0 0 100 118" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2=".6" y2="1">
          <stop offset="0" stopColor={cor} />
          <stop offset="1" stopColor="#0E0B2E" />
        </linearGradient>
        <radialGradient id={`${id}l`}>
          <stop offset="0" stopColor="#fff" stopOpacity=".45" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="100" height="118" fill={`url(#${id})`} />
      <path d="M-10 40 60-20M-10 66 86-18M14 130 110 46M46 130 110 74" stroke="#fff" strokeOpacity=".08" strokeWidth="7" fill="none" />
      <ellipse cx="66" cy="46" rx="46" ry="48" fill={`url(#${id}l)`} />
      <path d="M8 118c2-22 14-30 29-34l5-4h16l5 4c15 4 27 12 29 34Z" fill="#14123A" />
      <path d="M40 82l10 11 10-11 5 4-15 17-15-17Z" fill={cor} />
      <path d="M42 66h16v17l-8 8-8-8Z" fill="#231E52" />
      <ellipse cx="50" cy="50" rx="19" ry="22" fill="#2C2663" />
      <path d="M31 49c-2-18 8-26 20-26 13 0 21 9 18 27-2-8-6-12-11-15-5 5-15 8-27 14Z" fill="#14123A" />
      <path d="M67 42c2 4 3 9 2 14-1 8-6 13-11 15" stroke="#fff" strokeOpacity=".35" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M28.5 50C27 31 37 20 50 20s23 11 21.5 30" stroke="#F1EEFF" strokeWidth="4.5" fill="none" strokeLinecap="round" />
      <rect x="23.5" y="45" width="10" height="18" rx="5" fill="#F1EEFF" />
      <rect x="66.5" y="45" width="10" height="18" rx="5" fill="#F1EEFF" />
      <rect x="26.5" y="49" width="3" height="10" rx="1.5" fill={cor} />
      <rect x="70.5" y="49" width="3" height="10" rx="1.5" fill={cor} />
      <path d="M28 62c1 8 7 11 14 11" stroke="#F1EEFF" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <rect x="41" y="70.5" width="8" height="5" rx="2.5" fill="#F1EEFF" />
    </svg>
  );
}
