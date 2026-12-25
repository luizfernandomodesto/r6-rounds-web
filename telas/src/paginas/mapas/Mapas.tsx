import { useMemo } from 'react';
import { adversariosDoPeriodo } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { Cabeca } from '../../componentes/Cabeca';
import { Dobra } from '../../componentes/Dobra';
import { Vazio } from '../../componentes/Estados';
import { Filtros } from '../../componentes/Filtros';
import { Grade, type Molde } from '../../componentes/Grade';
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
import { EnvioParado, PeriodoEAtualizado, Rodape } from '../comuns/Atualizado';
import type { PaginaDeDados } from '../inicio/Inicio';
import { PorDuelo } from '../todos/PorDuelo';
import { Bans } from './Bans';
import { Bombs } from './Bombs';
import { contasDoMapa, mapaEscolhido } from './contas';
import { HeroiDoMapa } from './Heroi';
import { NumerosDoMapa } from './Numeros';
import { Perdidos } from './Perdidos';
import { Quem } from './Quem';
import { SeletorDeMapa } from './SeletorDeMapa';

const MOLDE: Molde = {
  larga: 'hhhhkkkkkkkk/hhhhbbbbbbbb/qqqqddddpppp/nnnnnnnnnnnn/oooooooooooo',
  media: 'hhhhhkkkkkkk/bbbbbbbbbbbb/qqqqqqpppppp/dddddddddddd/nnnnnnnnnnnn/oooooooooooo',
};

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
        sub={<PeriodoEAtualizado dias={dias} conferidaEm={conferidaEm} />}
        lado={<Filtros tela={t(T.titulo)} adversarios={adversarios} />}
      />
      <EnvioParado conferidaEm={conferidaEm} />
      <SeletorDeMapa mapa={mapa} />
      {!contas || contas.linha.scrims === 0 ? (
        <Vazio titulo={t(contas ? T.semNoMapa : I.semNada)} acao={<Botao onClick={limpar}>{t(F.limpar)}</Botao>} />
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
