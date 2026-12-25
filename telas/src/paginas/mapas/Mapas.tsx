import { type ReactNode, useLayoutEffect, useMemo } from 'react';
import { adversariosDoPeriodo } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { Cabeca } from '../../componentes/Cabeca';
import { Dobra } from '../../componentes/Dobra';
import { Vazio } from '../../componentes/Estados';
import { Filtros } from '../../componentes/Filtros';
import { Grade, type Molde } from '../../componentes/Grade';
import { IconeDefesa } from '../../componentes/Icones';
import { Operadores } from '../../componentes/Operadores';
import { CAMINHOS, semBarraNoFim } from '../../nucleo/destinos';
import { enderecoCom, paraAsContas } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { navegar, useEndereco } from '../../nucleo/rota';
import { useFiltrosComuns } from '../../nucleo/useFiltros';
import { usePool } from '../../nucleo/usePool';
import { useVisao } from '../../nucleo/visao';
import { filtros as F } from '../../textos/filtros';
import { inicio as I } from '../../textos/inicio';
import { mapas as T } from '../../textos/mapas';
import { EnvioParado, PeriodoEAtualizado, Rodape } from '../comuns/Atualizado';
import { contasDoInicio } from '../inicio/contas';
import type { PaginaDeDados } from '../inicio/Inicio';
import { PorDuelo } from '../todos/PorDuelo';
import { VariosMapas } from '../todos/Todos';
import { Bans } from './Bans';
import { Bombs } from './Bombs';
import { contasDoMapa, mapaEscolhido } from './contas';
import { HeroiDoMapa } from './Heroi';
import { NumerosDoMapa } from './Numeros';
import { Perdidos } from './Perdidos';
import { Quem } from './Quem';

const MOLDE: Molde = {
  larga: 'hhhhkkkkkkkk/hhhhbbbbbbbb/qqqqddddpppp/nnnnnnnnnnnn/oooooooooooo',
  media: 'hhhhhkkkkkkk/bbbbbbbbbbbb/qqqqqqpppppp/dddddddddddd/nnnnnnnnnnnn/oooooooooooo',
};

/** Maps com um mapa só: como o time está nele. */
function UmMapa({ dados, conferidaEm, mapa, contas, limpar }: PaginaDeDados & { mapa: string; contas: ReturnType<typeof contasDoMapa> | null; limpar: ReactNode }) {
  const t = useT();
  const { busca } = useEndereco();
  return (
    <>
      {!contas || contas.linha.scrims === 0 ? (
        <Vazio titulo={t(contas ? T.semNoMapa : I.semNada)} acao={limpar} />
      ) : (
        <Grade
          className="g-mapa"
          molde={MOLDE}
          quadros={[
            ['h', 'mapas.winrate', <HeroiDoMapa contas={contas} />],
            ['k', 'mapas.numeros', <NumerosDoMapa contas={contas} />],
            ['b', 'mapas.bombs', <Bombs key={`b-${mapa}`} contas={contas} />],
            ['q', 'mapas.jogadores', <Quem contas={contas} />],
            ['d', 'mapas.duelos', <PorDuelo porDuelo={contas.porDuelo} />],
            ['p', 'mapas.perdidos', <Perdidos contas={contas} dados={dados} todos={enderecoCom(CAMINHOS.rounds, busca, { mapa })} />],
            ['n', 'mapas.bans', <Bans contas={contas} />],
            [
              'o',
              'mapas.operadores',
              <Dobra classe="g-ops" titulo={t(T.operadores)} resumo={`${t(I.ataque)} / ${t(I.defesa)}`} icone={<IconeDefesa />}>
                <Operadores key={mapa} painel={contas.operadores} />
              </Dobra>,
            ],
          ]}
        />
      )}
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} />
    </>
  );
}

/**
 * Maps, em que o filtro de mapas diz o que se vê: um mapa abre a tela dele; todos, ou vários marcados, a que junta os mapas. Cada uma tem o seu
 * endereço (o administrador esconde uma sem a outra), e um endereço que não combina com os mapas dele é corrigido. O alto é o mesmo
 * nas duas: a lista de mapas continua aberta enquanto a pessoa marca.
 */
export function Mapas({ dados, tabelas, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const { caminho, busca } = useEndereco();
  const { abre } = useVisao();
  const { escolhidos } = usePool();
  const { filtros, limpar } = useFiltrosComuns();
  const filtro = useMemo(() => paraAsContas(filtros), [filtros]);
  const um = abre(CAMINHOS.mapas) && (escolhidos.length === 1 || !abre(CAMINHOS.todosOsMapas));
  const mapa = um ? mapaEscolhido(dados, filtro, escolhidos[0] ?? '') : '';
  const contas = useMemo(() => (mapa ? contasDoMapa(dados, filtro, mapa) : null), [dados, filtro, mapa]);
  const juntos = useMemo(() => (um ? null : contasDoInicio(dados, filtro)), [dados, filtro, um]);
  const adversarios = useMemo(() => adversariosDoPeriodo(dados, filtro), [dados, filtro]);

  const lugar = um ? CAMINHOS.mapas : CAMINHOS.todosOsMapas;
  const certo = um && mapa && escolhidos.length !== 1 ? enderecoCom(lugar, busca, { mapa }) : lugar + busca;
  const errado = semBarraNoFim(caminho) !== lugar || certo !== lugar + busca;
  useLayoutEffect(() => {
    if (errado) navegar(certo, { trocar: true });
  }, [errado, certo]);

  const dias = juntos ? (juntos.periodo ? [juntos.periodo.inicio, juntos.periodo.fim] : []) : (contas?.jogos.flatMap((j) => (j.dia === null ? [] : [j.dia])) ?? []);
  const daPagina = { dados, tabelas, conferidaEm, limpar: <Botao onClick={limpar}>{t(F.limpar)}</Botao> };
  return (
    <>
      <Cabeca
        titulo={t(T.titulo)}
        sub={<PeriodoEAtualizado dias={dias} conferidaEm={conferidaEm} />}
        lado={<Filtros tela={t(T.titulo)} adversarios={adversarios} />}
      />
      <EnvioParado conferidaEm={conferidaEm} />
      {juntos ? <VariosMapas {...daPagina} contas={juntos} /> : <UmMapa {...daPagina} mapa={mapa} contas={contas} />}
    </>
  );
}
