import type { Medida } from '../../../../shared/painel/src/analises/index.ts';
import { Trilho } from '../../componentes/Barras';
import { Dobra } from '../../componentes/Dobra';
import { IconeJogadores } from '../../componentes/Icones';
import { classes } from '../../componentes/classes';
import { numero, porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { conversao as C } from '../../textos/conversao';
import { jogadores as T } from '../../textos/jogadores';
import type { ContasDoJogador, Eixo } from './contas';

const NOMES = { kd: T.kd, kpr: T.killsPorRound, srv: T.sobrevivencia, kost: T.kost, duelos: C.deOpk } satisfies Record<Medida, unknown>;
const EM_PORCENTO: ReadonlySet<Medida> = new Set(['srv', 'kost', 'duelos']);

interface Pronto extends Eixo {
  nome: string;
  texto: string;
  acima: boolean;
}

/** Os cinco eixos num radar (computador); no celular, as mesmas medidas em barras com a marca da média. */
function Radar({ eixos, rotulo }: { eixos: readonly Pronto[]; rotulo: string }) {
  const cx = 200;
  const cy = 160;
  const r = 108;
  const n = eixos.length;
  const ponto = (i: number, k: number): [number, number] => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k];
  };
  const poligono = (k: (e: Pronto) => number) =>
    eixos
      .map((e, i) =>
        ponto(i, k(e))
          .map((v) => v.toFixed(1))
          .join(','),
      )
      .join(' ');
  return (
    <svg className="radar" viewBox="-20 0 440 330" role="img" aria-label={rotulo}>
      {[0.25, 0.5, 0.75, 1].map((k) => (
        <polygon key={k} className="r-grade" points={poligono(() => k)} />
      ))}
      {eixos.map((e, i) => (
        <line key={e.medida} className="r-grade" x1={cx} y1={cy} x2={ponto(i, 1)[0]} y2={ponto(i, 1)[1]} />
      ))}
      <polygon className="r-media" points={poligono((e) => e.media)} />
      <polygon className="r-jog" points={poligono((e) => e.valor)} />
      {eixos.map((e, i) => (
        <circle key={e.medida} className="r-pt" cx={ponto(i, e.valor)[0]} cy={ponto(i, e.valor)[1]} r="3.6" />
      ))}
      {eixos.map((e, i) => {
        const [x, y] = ponto(i, 1.2);
        const ancora = Math.abs(x - cx) < 20 ? 'middle' : x > cx ? 'start' : 'end';
        const dy = y < cy - r * 0.8 ? -12 : y > cy + r * 0.5 ? 8 : -2;
        return (
          <g key={e.medida}>
            <text className={classes('r-val', e.acima ? 'bom' : 'ruim')} x={x} y={y + dy} textAnchor={ancora}>
              {e.texto}
            </text>
            <text className="r-nome" x={x} y={y + dy + 16} textAnchor={ancora}>
              {e.nome}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function Comparado({ contas }: { contas: ContasDoJogador }) {
  const t = useT();
  const { lingua } = useLingua();
  const eixos: Pronto[] = contas.eixos.map((e) => ({
    ...e,
    nome: t(NOMES[e.medida]),
    texto: e.numero === null ? t(T.nenhum) : EM_PORCENTO.has(e.medida) ? porCento(e.numero, 0, lingua) : numero(e.numero, 2, lingua),
    acima: e.numero !== null && e.numeroDaMedia !== null && e.numero >= e.numeroDaMedia - 1e-9,
  }));
  const comNumero = eixos.filter((e) => e.numero !== null);
  return (
    <Dobra
      classe="g-radar"
      titulo={t(T.comparacao)}
      icone={<IconeJogadores />}
      resumo={comNumero.length ? t(T.acimaEm, { n: comNumero.filter((e) => e.acima).length, total: comNumero.length }) : t(T.semRounds)}
    >
      {comNumero.length === 0 ? (
        <p className="sem-grafico">{t(T.semRounds)}</p>
      ) : (
        <>
          <Radar eixos={eixos} rotulo={`${t(T.comparacao)}: ${eixos.map((e) => `${e.nome} ${e.texto}`).join(', ')}`} />
          <ul className="compara">
            {eixos.map((e) => (
              <li key={e.medida}>
                <span className="c-nome">{e.nome}</span>
                <span className="c-barra">
                  <Trilho valor={e.valor} cor={e.acima ? 'bom' : 'ruim'} />
                  <u style={{ left: `${(e.media * 100).toFixed(1)}%` }} />
                </span>
                <b className={e.acima ? 'bom' : 'ruim'}>{e.texto}</b>
              </li>
            ))}
          </ul>
          <p className="legenda radar-leg">
            <span className="jog">{t(T.jogador)}</span>
            <span className="media">{t(T.mediaDoTime)}</span>
            <span className="nota">{t(T.cemEOMelhor)}</span>
          </p>
        </>
      )}
    </Dobra>
  );
}
