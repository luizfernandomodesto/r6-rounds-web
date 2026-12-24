/** O que as tabelas por mapa da Home têm em comum: a coluna do mapa e as linhas de A a Z, como na planilha. */
import type { ReactNode } from 'react';
import type { LinhaDaHomepage } from '../../../../shared/painel/src/index.ts';
import { Miniatura } from '../../componentes/Miniatura';
import type { Coluna } from '../../componentes/Tabela';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { tabelas as T } from '../../textos/tabelas';
import type { ContasDoInicio } from './contas';

export type Linha = LinhaDaHomepage;
export const DE_A_A_Z = { id: 'mapa', sentido: 'ascending' } as const;
export const chaveDaLinha = (m: Linha): string => m.mapa;

/** Só os mapas jogados no filtro. */
export const linhasDasTabelas = (contas: ContasDoInicio): Linha[] => contas.painel.mapas.filter((m) => m.scrims > 0);

export function useColunaDoMapa(): Coluna<Linha> {
  const t = useT();
  const { busca } = useEndereco();
  return {
    id: 'mapa',
    titulo: t(T.mapa),
    valor: (m) => m.mapa,
    celula: (m) => (
      <Link className="nome-do-mapa" para={enderecoCom(CAMINHOS.mapas, busca, { mapa: m.mapa })}>
        <Miniatura mapa={m.mapa} />
        <span>{m.mapa}</span>
      </Link>
    ),
    pe: t(T.total),
  };
}

export const coluna = (id: string, titulo: string, valor: (m: Linha) => number, celula: (m: Linha) => ReactNode, pe: ReactNode, classe?: string): Coluna<Linha> => ({
  id,
  titulo,
  valor,
  celula,
  pe,
  ...(classe && { classe }),
});
