import { useMemo } from 'react';
import { adversariosDoPeriodo, formatarDia } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { Cabeca } from '../../componentes/Cabeca';
import { Dobra } from '../../componentes/Dobra';
import { Vazio } from '../../componentes/Estados';
import { Filtros } from '../../componentes/Filtros';
import { IconeDefesa } from '../../componentes/Icones';
import { Operadores } from '../../componentes/Operadores';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom, paraAsContas } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { useEndereco } from '../../nucleo/rota';
import { useFiltroDaPagina, useFiltrosComuns } from '../../nucleo/useFiltros';
import { filtros as F } from '../../textos/filtros';
import { inicio as I } from '../../textos/inicio';
import { mapas as T } from '../../textos/mapas';
import { EnvioParado, Rodape, Selo } from '../comuns/Atualizado';
import type { PaginaDeDados } from '../inicio/Inicio';
import { Bans } from './Bans';
import { Bombs } from './Bombs';
import { contasDoMapa, mapaEscolhido } from './contas';
import { HeroiDoMapa } from './Heroi';
import { NumerosDoMapa } from './Numeros';
import { Perdidos } from './Perdidos';
import { Quem } from './Quem';
import { SeletorDeMapa } from './SeletorDeMapa';
import { Strats } from './Strats';

/** Um mapa por vez: como o time está nele. */
export function Mapas({ dados, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const { busca } = useEndereco();
  const { filtros, limpar } = useFiltrosComuns();
  const [pedido] = useFiltroDaPagina('mapa');
  const filtro = useMemo(() => paraAsContas(filtros), [filtros]);
  const mapa = mapaEscolhido(dados, filtro, pedido);
  const contas = useMemo(() => (mapa ? contasDoMapa(dados, filtro, mapa) : null), [dados, filtro, mapa]);
  const adversarios = useMemo(() => adversariosDoPeriodo(dados, filtro), [dados, filtro]);
  const dias = contas?.jogos.flatMap((j) => (j.dia === null ? [] : [j.dia])) ?? [];

  return (
    <>
      <Cabeca
        titulo={t(T.titulo)}
        sub={
          <>
            {dias.length > 0 && t(I.periodo, { inicio: formatarDia(Math.min(...dias)), fim: formatarDia(Math.max(...dias)) })} <Selo conferidaEm={conferidaEm} />
          </>
        }
        lado={<Filtros adversarios={adversarios} />}
      />
      <EnvioParado conferidaEm={conferidaEm} />
      <SeletorDeMapa dados={dados} mapa={mapa} />
      {!contas || contas.linha.scrims === 0 ? (
        <Vazio titulo={t(contas ? T.semNoMapa : I.semNada)} acao={<Botao onClick={limpar}>{t(F.limpar)}</Botao>} />
      ) : (
        <div className="g-mapa">
          <HeroiDoMapa contas={contas} />
          <NumerosDoMapa contas={contas} />
          <Bombs key={`b-${mapa}`} contas={contas} />
          <Quem contas={contas} />
          <Strats key={`s-${mapa}`} contas={contas} />
          <Perdidos contas={contas} dados={dados} todos={enderecoCom(CAMINHOS.rounds, busca, { mapa })} />
          <Bans contas={contas} />
          <Dobra classe="g-ops" titulo={t(T.operadores)} resumo={`${t(I.ataque)} / ${t(I.defesa)}`} icone={<IconeDefesa />}>
            <Operadores key={mapa} painel={contas.operadores} />
          </Dobra>
        </div>
      )}
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} />
    </>
  );
}
