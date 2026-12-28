import { useMemo } from 'react';
import type { JogadorENumeros, Lado } from '../../../shared/painel/src/index.ts';
import { useT } from '../nucleo/lingua';
import { useLargura } from '../nucleo/useLargura';
import { jogadores as T } from '../textos/jogadores';
import { AvatarDoJogador } from './Avatar';
import { type CampoDeNumero, useCamposDeNumeros } from './camposDeNumeros';
import { TituloExplicado } from './TituloExplicado';

type Linha = JogadorENumeros & { indice: number };

interface Props {
  /** Na ordem da planilha. */
  jogadores: readonly JogadorENumeros[];
  roundsComKills: number;
  /** O lado do bomb ou da strat. */
  lado: Lado;
}

/** Onde a tabela se divide para caber sem rolar para o lado: a partir de cada largura do quadro (px), os campos que começam outra parte. */
const DIVISOES: readonly (readonly [number, readonly string[]])[] = [
  [590, []],
  [350, ['opk']],
  [0, ['srv', 'conv']],
];

/** Os números de cada jogador num bomb ou numa strat, do maior Rating para o menor: os campos da tabela de "All" em Players, sem o Trade D% (pedido do analista: só naquela aba). */
export function TabelaDeNumeros({ jogadores: naOrdemDaPlanilha, roundsComKills, lado }: Props) {
  const jogadores = useMemo(() => naOrdemDaPlanilha.map((j, indice): Linha => ({ ...j, indice })).sort((a, b) => b.rating - a.rating), [naOrdemDaPlanilha]);
  const campos = useCamposDeNumeros(jogadores, roundsComKills, lado).filter((c) => c.id !== 'trade');
  const [area, largura] = useLargura<HTMLDivElement>();
  // num quadro estreito, em duas ou três partes, uma embaixo da outra: nenhum campo fica escondido para o lado
  const cortes = DIVISOES.find(([de]) => largura >= de)![1].map((id) => campos.findIndex((c) => c.id === id));
  const partes = [0, ...cortes].map((de, i) => campos.slice(de, cortes[i]));
  return (
    <div ref={area}>
      {partes.map((parte) => (
        <Parte key={parte[0]!.id} campos={parte} jogadores={jogadores} />
      ))}
    </div>
  );
}

function Parte({ campos, jogadores }: { campos: readonly CampoDeNumero[]; jogadores: readonly Linha[] }) {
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
              <th scope="row">
                <span className="com-foto">
                  <AvatarDoJogador nome={j.jogador} indice={j.indice} tamanho="mini" />
                  {j.jogador}
                </span>
              </th>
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
