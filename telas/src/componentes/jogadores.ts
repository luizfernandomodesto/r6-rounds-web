/** A foto de cada jogador, em telas/public/jogadores: o retrato (nome.webp) e o rosto pequeno (nome-p.webp). */
const COM_FOTO = new Set(['atom', 'gmz', 'hotancold', 'kason', 'spiritz']);
const APELIDOS: Readonly<Record<string, string>> = { gomez: 'gmz' };

/** null = sem foto (a tela mostra as iniciais ou o desenho). */
export function fotoDoJogador(nome: string, grande = false): string | null {
  const chave = nome.trim().toLowerCase();
  const arquivo = APELIDOS[chave] ?? chave;
  return COM_FOTO.has(arquivo) ? `/jogadores/${arquivo}${grande ? '' : '-p'}.webp` : null;
}
