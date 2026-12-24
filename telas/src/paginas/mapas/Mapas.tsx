import { useEffect, useMemo, useRef } from 'react';
import { adversariosDoPeriodo, formatarDia } from '../../../../shared/painel/src/index.ts';
import { Botao } from '../../componentes/Botao';
import { Cabeca } from '../../componentes/Cabeca';
import { Dobra } from '../../componentes/Dobra';
import { Vazio } from '../../componentes/Estados';
import { Filtros } from '../../componentes/Filtros';
import { IconeDefesa, IconeSeta } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { Operadores } from '../../componentes/Operadores';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom, paraAsContas, soComuns } from '../../nucleo/filtros';
import { useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { useFiltroDaPagina, useFiltrosComuns } from '../../nucleo/useFiltros';
import { filtros as F } from '../../textos/filtros';
import { inicio as I } from '../../textos/inicio';
import { mapas as T } from '../../textos/mapas';
import { EnvioParado, Rodape, Selo } from '../comuns/Atualizado';
import type { PaginaDeDados } from '../inicio/Inicio';
import { Bans } from './Bans';
import { Bombs } from './Bombs';
import { contasDoMapa, listaDeMapas, mapaEscolhido } from './contas';
import { HeroiDoMapa } from './Heroi';
import { NumerosDoMapa } from './Numeros';
import { Perdidos } from './Perdidos';
import { Quem } from './Quem';
import { Strats } from './Strats';

/** Um mapa por vez: como o time está nele. */
export function Mapas({ dados, conferidaEm }: PaginaDeDados) {
  const t = useT();
  const { busca } = useEndereco();
  const { filtros, limpar } = useFiltrosComuns();
  const [pedido] = useFiltroDaPagina('mapa');
  const filtro = useMemo(() => paraAsContas(filtros), [filtros]);
  const lista = useMemo(() => listaDeMapas(dados), [dados]);
  const mapa = mapaEscolhido(dados, filtro, pedido);
  const contas = useMemo(() => (mapa ? contasDoMapa(dados, filtro, mapa) : null), [dados, filtro, mapa]);
  const adversarios = useMemo(() => adversariosDoPeriodo(dados, filtro), [dados, filtro]);
  const dias = contas?.jogos.flatMap((j) => (j.dia === null ? [] : [j.dia])) ?? [];
  const seletor = useRef<HTMLElement>(null);

  // no celular o seletor rola de lado: o mapa escolhido fica à vista
  useEffect(() => {
    const faixa = seletor.current;
    const atual = faixa?.querySelector<HTMLElement>('[aria-current]');
    if (faixa && atual) faixa.scrollLeft = atual.offsetLeft - (faixa.clientWidth - atual.offsetWidth) / 2;
  }, [mapa]);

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
      <nav className="seletor" aria-label={t(T.mapa)} ref={seletor}>
        {lista.map((m) => (
          <Link key={m} para={enderecoCom(CAMINHOS.mapas, busca, { mapa: m })} aria-current={m === mapa ? 'page' : undefined}>
            <Miniatura mapa={m} tamanho="mini" />
            <span>{m}</span>
          </Link>
        ))}
      </nav>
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
      <p className="rodape-link">
        <Link className="link" para={CAMINHOS.tabela + soComuns(busca)}>
          {t(I.tabelaDeMapas)}
          <IconeSeta />
        </Link>
      </p>
      <Rodape conferidaEm={conferidaEm} avisos={dados.avisos} />
    </>
  );
}
