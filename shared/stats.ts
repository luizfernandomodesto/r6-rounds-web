/**
 * As estatísticas agregadas vindas do coletor de r6tv.online (ferramentas/scraper/).
 * São um mundo à parte das partidas oficiais (shared/partidas.ts) e da planilha: os dados
 * aqui são winrates, picks, bans e performance por mapa/evento/time/jogador — já
 * agregados na fonte, e não partida por partida.
 *
 * O coletor manda o JSON processado comprimido com gzip. O site guarda e serve
 * como está, com Content-Encoding: gzip e ETag para cache.
 */

export const ROTAS_DOS_STATS = {
  gravar: '/api/envio/stats',
} as const;

export interface RespostaDoEnvioDosStats {
  situacao: 'gravada' | 'sem_mudanca';
  tamanho: number;
}

export interface RespostaStats {
  /** Muda quando os stats mudam; null = ainda não chegou nada. */
  versao: string | null;
  recebidoEm: number | null;
}
