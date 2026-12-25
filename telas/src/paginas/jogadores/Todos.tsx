import type { GanhosEPerdas } from '../../../../shared/painel/src/analises/index.ts';
import type { LinhaIndividual, PainelIndividualStats } from '../../../../shared/painel/src/paineis/individualStats.ts';
import { useCamposDeNumeros } from '../../componentes/camposDeNumeros';
import { useMapasEmPalavras } from '../../componentes/EscolhaDeMapas';
import { type Coluna, Tabela } from '../../componentes/Tabela';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { conversao as C } from '../../textos/conversao';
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
  const campos = useCamposDeNumeros(grupo.jogadores, grupo.roundsComKills);
  const colunas: Coluna<Linha>[] = [
    {
      id: 'jogador',
      titulo: t(T.jogador),
      valor: (l) => l.jogador,
      celula: (l) => <NomeDoJogador nome={l.jogador} indice={l.indice} lado={lado} />,
      pe: t(T.time),
    },
    ...campos.map((c) => ({ id: c.id, titulo: t(c.titulo), valor: c.valor, celula: c.celula, pe: c.time })),
  ];
  return (
    <section className="cartao g-todos">
      <div className="cab">
        <h2>{t(T.todosOsJogadores)}</h2>
        {rounds.w + rounds.l > 0 && (
          <p className="todos-win">
            {t(T.winrateDoTime)} <b>{porCento(rounds.w / (rounds.w + rounds.l), 0, lingua)}</b>
          </p>
        )}
      </div>
      <div className="todos-filtro">
        <strong>{texto}</strong>
        <p className="nota">{t(T.roundsNaTabela, { n: grupo.rounds, k: grupo.roundsComKills })}</p>
      </div>
      <Tabela colunas={colunas} linhas={linhas} chave={(l) => l.jogador} rotulo={t(T.todosOsJogadores)} inicial={{ id: 'kd', sentido: 'descending' }} />
      <p className="nota">{t(C.deRoundQuer)}</p>
    </section>
  );
}
