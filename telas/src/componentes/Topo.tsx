/**
 * O topo das telas com filtros. O lugar deles é um só, aqui, para ninguém procurar ao trocar de aba (pedido do analista): no computador
 * uma fila embaixo do título, a partir da esquerda, com os quatro de toda tela primeiro, depois o lado e depois os da tela; no celular
 * o botão "Filters" na ponta do título e, embaixo, o lado.
 */
import type { ReactNode } from 'react';
import { useNoCelular } from '../nucleo/useTelaEstreita';
import { Cabeca } from './Cabeca';
import { EscolhaExtra, Filtros, type FiltrosDaTela, naFila } from './Filtros';

export function Topo({ sub, troca, ...filtros }: FiltrosDaTela & { sub?: ReactNode; troca?: ReactNode }) {
  const noCelular = useNoCelular();
  const aVista = noCelular ? (filtros.extras?.filter(naFila) ?? []) : [];
  const visao = troca && <div className="cabeca-acoes">{troca}</div>;
  // a mesma ordem na página e na tela, para o teclado e o leitor de tela
  return (
    <Cabeca titulo={filtros.tela} sub={sub}>
      {!noCelular && visao}
      <div className="cabeca-f">
        <Filtros {...filtros} />
      </div>
      {noCelular && visao}
      {aVista.map((e) => (
        <EscolhaExtra key={e.id} filtro={e} />
      ))}
    </Cabeca>
  );
}
