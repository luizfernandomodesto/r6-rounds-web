import type { ReactNode } from 'react';

/** Os traços que o card de um scrim também desenha na imagem dele (paginas/vods/desenho.ts). */
export const TRACO_DO_ATAQUE =
  'M3.5 3.5h3.2L17 13.8M3.5 3.5v3.2L13.8 17M20.5 3.5h-3.2L14 6.8M20.5 3.5v3.2L17.2 10M10 14l-3.2 3.2M12.8 18.2l5.4-5.4M11.2 18.2 5.8 12.8M17 17l3.5 3.5M7 17l-3.5 3.5';
export const TRACO_DA_DEFESA = 'M12 3.5 19 6v5.5c0 4.5-3 7.6-7 9-4-1.4-7-4.5-7-9V6zM9 12l2.2 2.2 4.3-4.2';

/** Os ícones do desenho: traço de 1,9 px, cantos redondos, na cor do texto. */
function Ic({ children, classe = 'ic', traco = 1.9 }: { children: ReactNode; classe?: string; traco?: number }) {
  return (
    <svg className={classe} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={traco} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

/** Uma casa. */
export const IconeInicio = () => (
  <Ic>
    <path d="M3 11.2 12 3.8l9 7.4" />
    <path d="M5.5 9.3v9.2a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V9.3" />
    <path d="M9.8 20.5V15a1 1 0 0 1 1-1h2.4a1 1 0 0 1 1 1v5.5" />
  </Ic>
);
/** Uma tela com um vídeo. */
export const IconeVods = () => (
  <Ic>
    <rect x="3" y="4" width="18" height="13" rx="2.5" />
    <path d="m10.3 7.9 4.4 2.6-4.4 2.6zM8 20.5h8" />
  </Ic>
);
export const IconeMapas = () => (
  <Ic>
    <path d="M9 4.5 3.5 6.5v13L9 17.5l6 2 5.5-2v-13l-5.5 2-6-2z" />
    <path d="M9 4.5v13M15 6.5v13" />
  </Ic>
);
/** Um quadro tático: a peça, o caminho e o alvo. */
export const IconeStrats = () => (
  <Ic>
    <circle cx="6" cy="17.5" r="2.7" />
    <path d="M6 11.5c0-4 2.6-6 6-6h4.5M13.8 2.8l2.9 2.7-2.9 2.7" />
    <path d="m14.5 14.5 5.5 5.5M20 14.5 14.5 20" />
  </Ic>
);
export const IconeJogadores = () => (
  <Ic>
    <circle cx="9" cy="8.5" r="3.6" />
    <path d="M2.8 19.5c.8-3.4 3.3-5 6.2-5s5.4 1.6 6.2 5" />
    <path d="M15.5 5.3a3.4 3.4 0 0 1 0 6.5M17.5 14.8c2 .6 3.3 2.2 3.8 4.7" />
  </Ic>
);
/** Uma lista: o play é só dos VODs, que ficam ao lado. */
export const IconeRounds = () => (
  <Ic>
    <path d="M10 6h10.5M10 12h10.5M10 18h10.5" />
    <circle cx="4.8" cy="6" r="1.3" />
    <circle cx="4.8" cy="12" r="1.3" />
    <circle cx="4.8" cy="18" r="1.3" />
  </Ic>
);
export const IconeFiltro = () => (
  <Ic>
    <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
    <circle cx="16" cy="7" r="2.4" />
    <circle cx="8" cy="17" r="2.4" />
  </Ic>
);
export const IconeSeta = () => (
  <Ic>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Ic>
);
export const IconeVolta = () => (
  <Ic>
    <path d="M19 12H5M11 18l-6-6 6-6" />
  </Ic>
);
export const IconeCerto = () => (
  <Ic traco={2.4}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Ic>
);
/** Um X dentro de um círculo: o que foi perdido. */
export const IconePerdido = () => (
  <Ic>
    <circle cx="12" cy="12" r="8" />
    <path d="m9.2 9.2 5.6 5.6M14.8 9.2l-5.6 5.6" />
  </Ic>
);
/** O funil da planilha: na coluna que está filtrada. */
export const IconeFunil = () => (
  <Ic>
    <path d="M4 5h16l-6.2 7.4V19l-3.6-2v-4.6z" fill="currentColor" />
  </Ic>
);
export const IconeChevron = () => (
  <Ic classe="ic chev" traco={2.2}>
    <path d="m7 10 5 5 5-5" />
  </Ic>
);
export const IconeSubir = () => (
  <Ic>
    <path d="M12 19.5v-15M5.5 11 12 4.5l6.5 6.5" />
  </Ic>
);
export const IconeFechar = () => (
  <Ic>
    <path d="M6 6l12 12M18 6 6 18" />
  </Ic>
);
export const IconeBusca = () => (
  <Ic>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="m15.5 15.5 4.5 4.5" />
  </Ic>
);
export const IconeAtaque = () => (
  <Ic>
    <path d={TRACO_DO_ATAQUE} />
  </Ic>
);
export const IconeDefesa = () => (
  <Ic>
    <path d={TRACO_DA_DEFESA} />
  </Ic>
);
export const IconeAlvo = () => (
  <Ic>
    <circle cx="12" cy="12" r="7.5" />
    <circle cx="12" cy="12" r="2.2" />
    <path d="M12 2.5V6M12 18v3.5M2.5 12H6M18 12h3.5" />
  </Ic>
);
export const IconeEscudo = () => (
  <Ic>
    <path d="M12 3.5 19 6v5.5c0 4.5-3 7.6-7 9-4-1.4-7-4.5-7-9V6z" />
  </Ic>
);
export const IconeRelogio = () => (
  <Ic>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Ic>
);
export const IconeCadeado = () => (
  <Ic>
    <rect x="5" y="10.5" width="14" height="10" rx="3" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2" />
  </Ic>
);
export const IconeAviso = () => (
  <Ic>
    <path d="M12 4 2.8 19.5h18.4z" />
    <path d="M12 10v4.2M12 17h.01" />
  </Ic>
);
export const IconeAlerta = () => (
  <Ic>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 8v4.5M12 15.8h.01" />
  </Ic>
);
/** O "i" de informação: ao lado de um título que tem explicação. */
export const IconeAjuda = () => (
  <Ic classe="ic ajuda" traco={2.2}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11.2v5M12 7.7h.01" />
  </Ic>
);
export const IconeSair = () => (
  <Ic>
    <path d="M10 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H10M15 8l4 4-4 4M19 12H9.5" />
  </Ic>
);
export const IconeSemDados = () => (
  <Ic>
    <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
    <path d="M3.5 10h17M9 14.5h6" />
  </Ic>
);
export const IconeSol = () => (
  <Ic>
    <circle cx="12" cy="12" r="4.2" />
    <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" />
  </Ic>
);
export const IconeLua = () => (
  <Ic>
    <path d="M20 14.2A8.3 8.3 0 0 1 9.8 4a8.3 8.3 0 1 0 10.2 10.2z" />
  </Ic>
);
/** Um olho: ver o site como outra pessoa vê. */
export const IconeOlho = () => (
  <Ic>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
    <circle cx="12" cy="12" r="2.9" />
  </Ic>
);
export const IconePlay = () => (
  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M8 5.4v13.2a1 1 0 0 0 1.53.85l10.2-6.6a1 1 0 0 0 0-1.7L9.53 4.55A1 1 0 0 0 8 5.4z" fill="currentColor" />
  </svg>
);

export const IconeLocal = () => (
  <Ic>
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.4" />
  </Ic>
);
export const IconePessoa = () => (
  <Ic>
    <circle cx="12" cy="8" r="3.8" />
    <path d="M5 20c.9-4 3.7-6 7-6s6.1 2 7 6" />
  </Ic>
);
export const IconeGrafico = () => (
  <Ic>
    <path d="M4 4.5v15h16" />
    <path d="m7.5 14.5 3.5-4 3 2.5 4.5-6" />
  </Ic>
);
export const IconeRaio = () => (
  <Ic>
    <path d="M13 3 5 13.5h6L10 21l8-10.5h-6z" />
  </Ic>
);
export const IconeTrofeu = () => (
  <Ic>
    <path d="M8 4h8v5a4 4 0 0 1-8 0z" />
    <path d="M8 6H4.5v1.5A3.5 3.5 0 0 0 8 11M16 6h3.5v1.5A3.5 3.5 0 0 1 16 11M12 13v4M8.5 20h7M10 17h4v3h-4z" />
  </Ic>
);
export const IconeAnterior = () => (
  <Ic>
    <path d="m14.5 6-6 6 6 6" />
  </Ic>
);
export const IconeProximo = () => (
  <Ic>
    <path d="m9.5 6 6 6-6 6" />
  </Ic>
);
/** Uma bandeira: os goals. */
export const IconeGoals = () => (
  <Ic>
    <path d="M5.5 21V3.6" />
    <path d="M5.5 4.8c4.4-2.3 7.4 2 13 .2v8.6c-5.6 1.8-8.6-2.5-13-.2" />
  </Ic>
);
export const IconeMais = () => (
  <Ic traco={2.2}>
    <path d="M12 5.5v13M5.5 12h13" />
  </Ic>
);
export const IconeLapis = () => (
  <Ic>
    <path d="M4.5 19.5l.9-4L16.3 4.6a2 2 0 0 1 2.8 0l.3.3a2 2 0 0 1 0 2.8L8.5 18.6z" />
    <path d="M14.3 6.6l3.1 3.1" />
  </Ic>
);
export const IconeLixeira = () => (
  <Ic>
    <path d="M4.5 6.8h15M9.5 6.5V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v1.5" />
    <path d="M6.5 7l.8 11.6a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9L17.5 7M10.2 11v5.3M13.8 11v5.3" />
  </Ic>
);
export const IconeCalendario = () => (
  <Ic>
    <rect x="3.8" y="5" width="16.4" height="15.2" rx="2.6" />
    <path d="M3.8 9.8h16.4M8.2 3v3.6M15.8 3v3.6" />
  </Ic>
);
/** Uma folha escrita. */
export const IconeFolha = () => (
  <Ic>
    <path d="M13.6 3.4H7.4a2 2 0 0 0-2 2v13.2a2 2 0 0 0 2 2h9.2a2 2 0 0 0 2-2V8.4z" />
    <path d="M13.6 3.4v5h5M9 13h6M9 16.6h4" />
  </Ic>
);
/** Um arquivo subindo. */
export const IconeEnviar = () => (
  <Ic>
    <path d="M12 15.5V4.8M7.6 9 12 4.6 16.4 9" />
    <path d="M4.5 15.5v2.8a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-2.8" />
  </Ic>
);
