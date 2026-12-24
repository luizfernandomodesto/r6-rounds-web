import { formatarDia } from '../../../../shared/painel/src/index.ts';
import { Dobra } from '../../componentes/Dobra';
import { Grafico, type Serie } from '../../componentes/Grafico';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import type { ContasDoInicio } from '../inicio/contas';

/** O winrate de rounds por semana (num período curto, por dia), no ataque e na defesa. No computador fica aberto; no celular, um toque. */
export function NoTempo({ contas }: { contas: ContasDoInicio }) {
  const t = useT();
  const { lingua } = useLingua();
  const { atk, def, porDia } = contas;
  // dia só com scrim sem placar não tem o que desenhar
  const noTempo = contas.noTempo.filter((s) => s.atk.n + s.def.n > 0);
  const titulo = t(porDia ? I.porDia : I.porSemana);
  const quando = (dia: number) => (porDia ? formatarDia(dia) : t(I.semanaDe, { dia: formatarDia(dia) }));
  const serie = (lado: 'atk' | 'def', nome: string): Serie => ({
    cor: lado,
    nome,
    valores: noTempo.map((s) => (s[lado].n > 0 ? s[lado].valor : null)),
    dicas: noTempo.map((s) => t(I.dicaDoTempo, { quando: quando(s.dia), lado: nome, pct: porCento(s[lado].valor, 0, lingua), w: s[lado].w, n: s[lado].n })),
  });
  const total = atk.n + def.n;
  return (
    <Dobra
      titulo={titulo}
      classe="g-graf"
      aberto
      extra={
        <p className="legenda">
          <span className="atk">
            {t(I.ataque)} <b>{porCento(atk.valor, 0, lingua)}</b>
          </span>
          <span className="def">
            {t(I.defesa)} <b>{porCento(def.valor, 0, lingua)}</b>
          </span>
        </p>
      }
    >
      {noTempo.length > 1 ? (
        <Grafico
          series={[serie('atk', t(I.ataque)), serie('def', t(I.defesa))]}
          xs={noTempo.map((s) => formatarDia(s.dia))}
          rotulo={titulo}
          formatarY={(v) => porCento(v, 0, lingua)}
          classe="semanas"
        />
      ) : (
        <p className="sem-grafico">{t(porDia ? I.semDias : I.semSemanas)}</p>
      )}
      <dl className="graf-pe">
        {(
          [
            ['atk', t(I.ataque), atk.n],
            ['def', t(I.defesa), def.n],
            ['tudo', t(I.total), total],
          ] as const
        ).map(([cor, nome, n]) => (
          <div key={cor} className={cor}>
            <dt>{nome}</dt>
            <dd>
              {n} <small>{t(I.palavraRounds)}</small>
            </dd>
          </div>
        ))}
      </dl>
    </Dobra>
  );
}
