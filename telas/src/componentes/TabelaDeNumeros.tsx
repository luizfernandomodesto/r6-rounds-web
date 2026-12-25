import type { JogadorENumeros } from '../../../shared/painel/src/index.ts';
import { useT } from '../nucleo/lingua';
import { useTelaEstreita } from '../nucleo/useTelaEstreita';
import { jogadores as T } from '../textos/jogadores';
import { type CampoDeNumero, useCamposDeNumeros } from './camposDeNumeros';
import { TituloExplicado } from './TituloExplicado';

interface Props {
  jogadores: readonly JogadorENumeros[];
  rounds: number;
  roundsComKills: number;
  /** Num quadro que tem meia tela a partir de 900 px. */
  meia?: boolean | undefined;
}

/** Os números de cada jogador num bomb ou numa strat: os mesmos campos da tabela de "All" em Players. */
export function TabelaDeNumeros({ jogadores, rounds, roundsComKills, meia = false }: Props) {
  const campos = useCamposDeNumeros(jogadores, roundsComKills);
  // no celular (e em meia tela pequena) em duas partes, uma embaixo da outra: nenhum campo fica escondido para o lado
  const duelos = campos.findIndex((c) => c.id === 'opk');
  const partes = useTelaEstreita(meia) ? [campos.slice(0, duelos), campos.slice(duelos)] : [campos];
  const t = useT();
  return (
    <>
      {partes.map((parte) => (
        <Parte key={parte[0]!.id} campos={parte} jogadores={jogadores} />
      ))}
      {/* KPR, SRV e KOST dividem só por estes: sem dizer quantos são, a conta não fecharia com o total de rounds */}
      {roundsComKills < rounds && <p className="nota">{t(T.roundsNaTabela, { n: rounds, k: roundsComKills })}</p>}
    </>
  );
}

function Parte({ campos, jogadores }: { campos: readonly CampoDeNumero[]; jogadores: readonly JogadorENumeros[] }) {
  const t = useT();
  return (
    <div className="rolagem numeros-area">
      <table className="strats numeros">
        <thead>
          <tr>
            <th scope="col">{t(T.jogador)}</th>
            {campos.map((c) => (
              <th key={c.id} scope="col" className="n">
                {c.conta ? <TituloExplicado qual={c.conta} curto /> : t(c.curto)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {jogadores.map((j) => (
            <tr key={j.jogador}>
              <th scope="row">{j.jogador}</th>
              {campos.map((c) => (
                <td key={c.id} className="n">
                  {c.celula(j)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{t(T.time)}</th>
            {campos.map((c) => (
              <td key={c.id} className="n">
                {c.time}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
