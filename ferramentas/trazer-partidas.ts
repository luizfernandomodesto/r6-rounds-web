/** Para o banco local e os testes do navegador: as partidas oficiais entram pelo coletor de verdade, lendo uma fonte inventada. */
import { inventarFonte } from './inventar-partidas.ts';
import { Fonte } from './partidas/fonte.ts';
import { rodar } from './partidas/rodada.ts';
import { abrirSite } from './partidas/site.ts';

/** `pedir` já entrou como administrador. Gera uma chave nova. */
export async function trazerPartidas(endereco: string, pedir: <T>(caminho: string, corpo?: object) => Promise<T>): Promise<void> {
  await pedir('/api/admin/partidas/config', { campeonatos: 'Liga Banana\nCopa Abacate', times: '-', combinar: 'qualquer', dias: '-', pausa: '1000', teto: '60', intervalo: '6' });
  const { chave } = await pedir<{ chave: string }>('/api/admin/partidas/chave', {});
  const site = abrirSite(endereco, chave);
  // (a fonte é de mentira: não precisa de pausa)
  const fonte = new Fonte({ endereco: 'https://fonte.exemplo', agente: 'inventado', pausa: 0, buscar: inventarFonte({ quantas: 40, ate: new Date() }).buscar, esperar: () => Promise.resolve() });
  await rodar(fonte, site, await site.estado(), { ensaio: false, aceitarQueda: false, invalidasAceitas: 0 });
}
