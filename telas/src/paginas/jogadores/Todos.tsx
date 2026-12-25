import type { GanhosEPerdas } from '../../../../shared/painel/src/analises/index.ts';
import type { LinhaIndividual, PainelIndividualStats } from '../../../../shared/painel/src/paineis/individualStats.ts';
import { useMapasEmPalavras } from '../../componentes/EscolhaDeMapas';
import { type Coluna, Tabela } from '../../componentes/Tabela';
import { numero, porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { jogadores as T } from '../../textos/jogadores';
import type { LadoDaTela } from './contas';
import { NomeDoJogador } from './NomeDoJogador';

type Linha = LinhaIndividual & { indice: number };

/** A aba Individual Stats: os cinco jogadores lado a lado, nos mapas do filtro. Os nomes abrem a tela de cada um. */
export function Todos({ painel, rounds, lado }: { painel: PainelIndividualStats; rounds: GanhosEPerdas; lado: LadoDaTela }) {
  const t = useT();
  const { lingua } = useLingua();
  const { texto } = useMapasEmPalavras();
  const grupo = painel.total[lado || 'geral'];
  const linhas: Linha[] = grupo.jogadores.map((l, indice) => ({ ...l, indice }));
  const soma = (f: (l: Linha) => number) => linhas.reduce((s, l) => s + f(l), 0);
  const mortes = soma((l) => l.mortes);
  const kills = soma((l) => l.kills);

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
      celula: (l) => <NomeDoJogador nome={l.jogador} indice={l.indice} lado={lado} />,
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
    <section className="cartao g-todos">
      <div className="cab">
        <h2>{t(T.todosOsJogadores)}</h2>
        {rounds.w + rounds.l > 0 && (
          <p className="todos-win">
            {t(T.winrateDoTime)} <b>{pct(rounds.w / (rounds.w + rounds.l))}</b>
          </p>
        )}
      </div>
      <div className="todos-filtro">
        <strong>{texto}</strong>
        <p className="nota">{t(T.roundsNaTabela, { n: grupo.rounds, k: grupo.roundsComKills })}</p>
      </div>
      <Tabela colunas={colunas} linhas={linhas} chave={(l) => l.jogador} rotulo={t(T.todosOsJogadores)} inicial={{ id: 'kd', sentido: 'descending' }} />
    </section>
  );
}
