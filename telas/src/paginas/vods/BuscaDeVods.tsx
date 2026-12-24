import { useMemo } from 'react';
import { Cabeca } from '../../componentes/Cabeca';
import { useT } from '../../nucleo/lingua';
import { ehDeFora } from '../../nucleo/pool';
import { vods as V } from '../../textos/vods';
import { EnvioParado, PeriodoEAtualizado, Rodape } from '../comuns/Atualizado';
import type { PaginaDeDados } from '../inicio/Inicio';
import { ListaDeVods } from './ListaDeVods';
import { scrimsDaLista } from './vods';

/**
 * A parte de baixo da Homepage da planilha, numa tela só dela: achar um mapa jogado e abrir o vídeo. Os filtros são os das
 * colunas; os das outras telas não valem aqui, e ficam no endereço para quando a pessoa voltar a elas.
 */
export function BuscaDeVods({ dados, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const lista = useMemo(() => scrimsDaLista(dados), [dados]);
  // o mesmo período do alto da Home: o do pool competitivo
  const dias = useMemo(() => lista.flatMap((j) => (j.dia === null || ehDeFora(j.mapa) ? [] : [j.dia])), [lista]);
  return (
    <>
      <Cabeca titulo={t(V.titulo)} sub={<PeriodoEAtualizado dias={dias} conferidaEm={conferidaEm} />} />
      <EnvioParado conferidaEm={conferidaEm} />
      <ListaDeVods dados={dados} lista={lista} />
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} />
    </>
  );
}
