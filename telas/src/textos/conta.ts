import type { Texto } from './tipos';

/** Minha conta. Língua e tema já funcionam; trocar a senha e sair de todos os aparelhos entram aqui depois. */
export const conta = {
  titulo: { pt: 'Minha conta', en: 'My account' },
  resumo: { pt: '{nome}, usuário {login}.', en: '{nome}, username {login}.' },
  lingua: { pt: 'Língua', en: 'Language' },
  linguaTexto: {
    pt: 'Os nomes das abas, dos blocos e das colunas ficam em inglês, como na planilha.',
    en: 'Tab, block and column names stay in English, as in the spreadsheet.',
  },
  linguaDoSite: { pt: 'Língua do site', en: 'Site language' },
  portugues: { pt: 'Português', en: 'Português' },
  ingles: { pt: 'English', en: 'English' },
  tema: { pt: 'Tema', en: 'Theme' },
  temaTexto: { pt: 'Vale só neste aparelho.', en: 'Applies to this device only.' },
  coresDoSite: { pt: 'Cores do site', en: 'Site colors' },
  claro: { pt: 'Claro', en: 'Light' },
  escuro: { pt: 'Escuro', en: 'Dark' },
} satisfies Record<string, Texto>;
