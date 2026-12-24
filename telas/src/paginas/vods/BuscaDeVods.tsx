import { useMemo } from 'react';
import { adversariosDoPeriodo } from '../../../../shared/painel/src/index.ts';
import { Cabeca } from '../../componentes/Cabeca';
import { Filtros } from '../../componentes/Filtros';
import { paraAsContas } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { useFiltrosComuns } from '../../nucleo/useFiltros';
import { vods as V } from '../../textos/vods';
import { EnvioParado, PeriodoEAtualizado, Rodape } from '../comuns/Atualizado';
import type { PaginaDeDados } from '../inicio/Inicio';
import { ListaDeVods } from './ListaDeVods';
import { scrimsDaLista } from './vods';

/** A parte de baixo da Homepage da planilha, numa tela só dela: achar um mapa jogado e abrir o vídeo. */
export function BuscaDeVods({ dados, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const { filtros, limpar } = useFiltrosComuns();
  const lista = useMemo(() => scrimsDaLista(dados, filtros), [dados, filtros]);
  const adversarios = useMemo(() => adversariosDoPeriodo(dados, paraAsContas(filtros)), [dados, filtros]);
  const dias = useMemo(() => lista.flatMap((j) => (j.dia === null ? [] : [j.dia])), [lista]);
  return (
    <>
      <Cabeca titulo={t(V.titulo)} sub={<PeriodoEAtualizado dias={dias} conferidaEm={conferidaEm} />} lado={<Filtros adversarios={adversarios} />} />
      <EnvioParado conferidaEm={conferidaEm} />
      <ListaDeVods dados={dados} lista={lista} filtros={filtros} limparFiltros={limpar} />
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} />
    </>
  );
}
