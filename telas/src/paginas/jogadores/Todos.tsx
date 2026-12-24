import { useEffect } from 'react';
import type { LinhaIndividual, PainelIndividualStats } from '../../../../shared/painel/src/paineis/individualStats.ts';
import { AvatarDoJogador } from '../../componentes/Avatar';
import { Escolha } from '../../componentes/Campo';
import { Dobra } from '../../componentes/Dobra';
import { IconeJogadores } from '../../componentes/Icones';
import { type Coluna, Tabela } from '../../componentes/Tabela';
import { CAMINHOS } from '../../nucleo/destinos';
import { enderecoCom } from '../../nucleo/filtros';
import { numero, porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { Link, useEndereco } from '../../nucleo/rota';
import { useFiltroDaPagina } from '../../nucleo/useFiltros';
import { jogadores as T } from '../../textos/jogadores';
import type { LadoDaTela } from './contas';

type Linha = LinhaIndividual & { indice: number };

/** A aba Individual Stats: os cinco jogadores lado a lado, no total ou num mapa. Os nomes abrem a tela de cada um. */
export function Todos({ painel, lado }: { painel: PainelIndividualStats; lado: LadoDaTela }) {
  const t = useT();
  const { lingua } = useLingua();
  const { busca } = useEndereco();
  const [mapa, mudarMapa] = useFiltroDaPagina('tmapa');
  const nomesDosMapas = painel.mapas.filter((m) => m.geral.rounds > 0).map((m) => m.mapa ?? '');
  const escolhido = nomesDosMapas.find((m) => m.toLowerCase() === mapa.toLowerCase()) ?? '';
  const bloco = escolhido ? painel.mapas.find((m) => m.mapa === escolhido)! : painel.total;
  const grupo = bloco[lado || 'geral'];
  const linhas: Linha[] = grupo.jogadores.map((l, indice) => ({ ...l, indice }));
  const soma = (f: (l: Linha) => number) => linhas.reduce((s, l) => s + f(l), 0);
  const mortes = soma((l) => l.mortes);
  const kills = soma((l) => l.kills);

  // quem chega pelo link "todos os jogadores" de um mapa vai direto para a tabela
  useEffect(() => {
    if (window.location.hash === '#todos') document.getElementById('todos')?.scrollIntoView();
  }, []);

  const pct = (v: number) => porCento(v, 0, lingua);
  // sem nenhum round com kills preenchidas, 0,00 pareceria um número de verdade
  const semKills = grupo.roundsComKills === 0;
  const k = (texto: string | number): string | number => (semKills ? '-' : texto);
  const n = (id: string, titulo: string, valor: (l: Linha) => number, celula: (l: Linha) => string | number, pe: string | number = ''): Coluna<Linha> => ({
    id,
    titulo,
    valor,
    celula,
    pe,
  });
  const colunas: Coluna<Linha>[] = [
    {
      id: 'jogador',
      titulo: t(T.jogador),
      valor: (l) => l.jogador,
      celula: (l) => (
        <Link className="nome-do-mapa" para={enderecoCom(CAMINHOS.jogadores, busca, { jogador: l.jogador, lado })}>
          <AvatarDoJogador nome={l.jogador} indice={l.indice} tamanho="mini" />
          <span>{l.jogador}</span>
        </Link>
      ),
      pe: t(T.time),
    },
    n('kd', t(T.kd), (l) => l.kd, (l) => k(numero(l.kd, 2, lingua)), k(numero(mortes ? kills / mortes : kills, 2, lingua))),
    n('kills', t(T.kills), (l) => l.kills, (l) => k(l.kills), k(kills)),
    n('mortes', t(T.mortes), (l) => l.mortes, (l) => k(l.mortes), k(mortes)),
    n('kpr', t(T.kpr), (l) => l.kpr, (l) => k(numero(l.kpr, 2, lingua))),
    n('srv', t(T.srv), (l) => l.srv, (l) => k(pct(l.srv))),
    n('kost', t(T.kost), (l) => l.kost, (l) => k(pct(l.kost))),
    n('opk', t(T.opk), (l) => l.opk, (l) => l.opk, soma((l) => l.opk)),
    n('opd', t(T.opd), (l) => l.opd, (l) => l.opd, soma((l) => l.opd)),
    n('conv', t(T.conversao), (l) => l.opkConversao, (l) => (l.opk ? pct(l.opkConversao) : '')),
    n('1vx', t(T.umContraXCurto), (l) => l.umContraX, (l) => l.umContraX, soma((l) => l.umContraX)),
    n('obj', t(T.objetivos), (l) => l.objetivos, (l) => l.objetivos, soma((l) => l.objetivos)),
  ];
  return (
    <div id="todos" className="g-todos">
      <Dobra classe="todos-caixa" titulo={t(T.todosOsJogadores)} icone={<IconeJogadores />} resumo={t(T.resumoDaTabela)} aberto={mapa !== ''}>
        <div className="todos-filtro">
          <Escolha
            rotulo={t(T.mapa)}
            valor={escolhido}
            opcoes={[{ valor: '', nome: t(T.todosOsMapasNaTabela) }, ...nomesDosMapas.map((m) => ({ valor: m, nome: m }))]}
            aoMudar={mudarMapa}
          />
          <p className="nota">{t(T.roundsNaTabela, { n: grupo.rounds, k: grupo.roundsComKills })}</p>
        </div>
        <Tabela colunas={colunas} linhas={linhas} chave={(l) => l.jogador} rotulo={t(T.todosOsJogadores)} inicial={{ id: 'kd', sentido: 'descending' }} />
      </Dobra>
    </div>
  );
}
