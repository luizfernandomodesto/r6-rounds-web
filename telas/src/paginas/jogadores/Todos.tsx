import { type GanhosEPerdas, operadorMaisUsado, type PainelOperadores } from '../../../../shared/painel/src/analises/index.ts';
import type { LinhaIndividual, PainelIndividualStats } from '../../../../shared/painel/src/paineis/individualStats.ts';
import { useCamposDeNumeros } from '../../componentes/camposDeNumeros';
import { useMapasEmPalavras } from '../../componentes/EscolhaDeMapas';
import { NotaDosRounds } from '../../componentes/NotaDosRounds';
import { Operador } from '../../componentes/Operador';
import { type Coluna, Tabela } from '../../componentes/Tabela';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { jogadores as T } from '../../textos/jogadores';
import type { LadoDaTela } from './contas';
import { NomeDoJogador } from './NomeDoJogador';

type Linha = LinhaIndividual & { indice: number };

/** O valor de quem tem "-", só para ordenar: de A a Z, depois de todos. */
const SEM_OPERADOR = '\uffff';

interface Props {
  painel: PainelIndividualStats;
  rounds: GanhosEPerdas;
  lado: LadoDaTela;
  /** Os operadores de cada um, na ordem dos jogadores do painel; null = esta conta não recebe operadores. */
  operadores: readonly PainelOperadores[] | null;
}

/** A aba Individual Stats: os cinco jogadores lado a lado, nos mapas do filtro. Os nomes abrem a tela de cada um. */
export function Todos({ painel, rounds, lado, operadores }: Props) {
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
    ...campos.map((c) => ({ id: c.id, titulo: t(c.titulo), conta: c.conta, valor: c.valor, celula: c.celula, pe: c.time })),
    // com um lado escolhido, só o operador dele
    ...(['atk', 'def'] as const)
      .filter((l) => operadores && (!lado || l === lado))
      .map((l): Coluna<Linha> => {
        const maisUsado = ({ indice }: Linha) => operadorMaisUsado(operadores![indice]!, l)?.operador;
        return {
          id: `op-${l}`,
          titulo: t(l === 'atk' ? T.atacanteMaisUsado : T.defensorMaisUsado),
          classe: 'c-op',
          texto: true,
          valor: (linha) => maisUsado(linha) ?? SEM_OPERADOR,
          celula: (linha) => {
            const operador = maisUsado(linha);
            return operador ? <Operador operador={operador} lado={l} /> : '-';
          },
          pe: '',
        };
      }),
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
        <NotaDosRounds rounds={grupo.rounds} comKills={grupo.roundsComKills} comTrocas={grupo.roundsComTrocas} sempre />
      </div>
      <Tabela colunas={colunas} linhas={linhas} chave={(l) => l.jogador} rotulo={t(T.todosOsJogadores)} inicial={{ id: 'rating', sentido: 'descending' }} />
    </section>
  );
}
