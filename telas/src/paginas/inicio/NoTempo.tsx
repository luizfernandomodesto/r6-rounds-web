import { useState } from 'react';
import { formatarDia } from '../../../../shared/painel/src/index.ts';
import { Grafico, type Serie } from '../../componentes/Grafico';
import { Seg } from '../../componentes/Seg';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { useNoCelular } from '../../nucleo/useTelaEstreita';
import { useVisao } from '../../nucleo/visao';
import { inicio as I } from '../../textos/inicio';
import { tabelas as T } from '../../textos/tabelas';
import { type ContasDoInicio, eixoDoGrafico, type Taxa } from './contas';

type Qual = 'lados' | 'mapas';
interface Linha {
  cor: Serie['cor'];
  nome: string;
  /** Um por dia ou semana da linha do tempo. */
  taxas: readonly Taxa[];
  dica: typeof I.dicaDoTempo;
}

/**
 * "Winrate Over Time": os rounds de cada lado ou os mapas, em cada semana (num período curto, em cada dia). Os números em cima são os da
 * última, ou os da que estiver com o mouse.
 */
export function NoTempo({ contas }: { contas: ContasDoInicio }) {
  const t = useT();
  const { lingua } = useLingua();
  const { ve } = useVisao();
  const noCelular = useNoCelular();
  // o winrate de cada lado e o dos mapas são de outros quadrados: o que a conta não vê lá também não aparece aqui
  const quais: Qual[] = !ve('inicio.lados') ? ['mapas'] : ve('inicio.mapas') ? ['lados', 'mapas'] : ['lados'];
  const [pedida, setPedida] = useState<Qual>('lados');
  /** O dia (ou a segunda-feira) com o mouse, o foco ou o último toque. */
  const [visto, setVisto] = useState<number | null>(null);
  const qual = quais.includes(pedida) ? pedida : quais[0]!;

  const { porDia, winrateNoTempo } = contas;
  // dia só com scrim sem placar não tem o que desenhar
  const comRounds = contas.noTempo.filter((s) => s.atk.n + s.def.n > 0);
  const dias = (qual === 'lados' ? comRounds : winrateNoTempo).map((s) => s.dia);
  const linhas: Linha[] =
    qual === 'lados'
      ? [
          { cor: 'atk', nome: t(I.ataque), taxas: comRounds.map((s) => s.atk), dica: I.dicaDoTempo },
          { cor: 'def', nome: t(I.defesa), taxas: comRounds.map((s) => s.def), dica: I.dicaDoTempo },
        ]
      : [{ cor: 'acao', nome: t(I.winrateDeMapas), taxas: winrateNoTempo, dica: T.dicaDoTempo }];
  const pct = (v: number) => porCento(v, 0, lingua);
  const quando = (dia: number) => (porDia ? formatarDia(dia) : t(I.semanaDe, { dia: formatarDia(dia) }));
  const series = linhas.map(
    ({ cor, nome, taxas, dica }): Serie => ({
      cor,
      nome,
      valores: taxas.map((x) => (x.n > 0 ? x.valor : null)),
      dicas: taxas.map((x, i) => t(dica, { quando: quando(dias[i]!), lado: nome, pct: pct(x.valor), w: x.w, n: x.n })),
    }),
  );
  const eixo = eixoDoGrafico(series.flatMap((s) => s.valores));
  // o filtro pode ter tirado da linha o dia que estava escolhido: volta para o último
  const achado = visto === null ? -1 : dias.indexOf(visto);
  const i = achado < 0 ? dias.length - 1 : achado;

  return (
    <section className="cartao hm-tempo" id="over-time" aria-label={t(T.noTempo)}>
      <div className="cab">
        <h2>{t(T.noTempo)}</h2>
        {quais.length > 1 && (
          <Seg
            rotulo={t(T.noTempo)}
            valor={qual}
            aoMudar={(v) => {
              setPedida(v);
              setVisto(null);
            }}
            opcoes={[
              { valor: 'lados', nome: t(T.sideWinrate) },
              { valor: 'mapas', nome: t(I.winrateDeMapas) },
            ]}
          />
        )}
        {dias.length > 1 && (
          <p className="legenda hm-numeros">
            <strong>{quando(dias[i]!)}</strong>
            {linhas.map(({ cor, nome, taxas }) => {
              const x = taxas[i]!;
              return (
                x.n > 0 && (
                  <span key={cor} className={cor}>
                    {nome} <b>{pct(x.valor)}</b>
                  </span>
                )
              );
            })}
          </p>
        )}
      </div>
      {dias.length > 1 ? (
        <Grafico
          series={series}
          xs={dias.map((d) => formatarDia(d))}
          rotulo={t(T.noTempo)}
          formatarY={pct}
          datas={noCelular ? 3 : 5}
          marcas={eixo.marcas}
          faixa={eixo.faixa}
          referencia={0.5}
          escolha={{ visto: i, aoVer: (qual) => setVisto(qual === null ? null : dias[qual]!) }}
        />
      ) : (
        <p className="hm-nada">{t(porDia ? I.semDias : I.semSemanas)}</p>
      )}
    </section>
  );
}
