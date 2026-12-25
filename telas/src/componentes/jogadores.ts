/** A foto de cada jogador, em telas/public/jogadores: o retrato (nome.webp) e o rosto pequeno (nome-p.webp). */
const COM_FOTO = new Set(['atom', 'gmz', 'hotancold', 'kason', 'spiritz']);
const APELIDOS: Readonly<Record<string, string>> = { gomez: 'gmz' };

const chaveDe = (nome: string): string => {
  const chave = nome.trim().toLowerCase();
  return APELIDOS[chave] ?? chave;
};

/** null = sem foto (a tela mostra as iniciais ou o desenho). */
export function fotoDoJogador(nome: string, grande = false): string | null {
  const arquivo = chaveDe(nome);
  return COM_FOTO.has(arquivo) ? `/jogadores/${arquivo}${grande ? '' : '-p'}.webp` : null;
}

/** A cor de cada um nos gráficos, escolhida pelo time (tokens --jog-...). */
const COR_DE: Readonly<Record<string, string>> = { atom: 'azul', gmz: 'laranja', hotancold: 'verde', spiritz: 'rosa', kason: 'vermelho' };

/** A classe da cor de cada jogador da lista. Quem ainda não tem cor escolhida fica com uma que ninguém da lista usa. */
export function coresDosJogadores(nomes: readonly string[]): string[] {
  const escolhidas = nomes.map((nome) => COR_DE[chaveDe(nome)]);
  const livres = Object.values(COR_DE).filter((cor) => !escolhidas.includes(cor));
  return escolhidas.map((cor) => `jog-${cor ?? livres.shift() ?? 'azul'}`);
}
