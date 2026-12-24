import { formatarDia } from '../../../../shared/painel/src/index.ts';
import { Dobra } from '../../componentes/Dobra';
import { Grafico, type Serie } from '../../componentes/Grafico';
import { porCento } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import { inicio as I } from '../../textos/inicio';
import type { ContasDoInicio } from '../inicio/contas';

/** O winrate de rounds por semana, no ataque e na defesa. No computador fica aberto; no celular, um toque. */
export function Semanas({ contas }: { contas: ContasDoInicio }) {
  const t = useT();
  const { lingua } = useLingua();
  const { atk, def, semanas } = contas;
  const serie = (lado: 'atk' | 'def', nome: string): Serie => ({
    cor: lado,
    nome,
    valores: semanas.map((s) => (s[lado].n > 0 ? s[lado].valor : null)),
    dicas: semanas.map((s) => t(I.dicaDaSemana, { semana: t(I.semanaDe, { dia: formatarDia(s.dia) }), lado: nome, pct: porCento(s[lado].valor, 0, lingua), w: s[lado].w, n: s[lado].n })),
  });
  const total = atk.n + def.n;
  return (
    <Dobra
      titulo={t(I.porSemana)}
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
      {semanas.length > 1 ? (
        <Grafico
          series={[serie('atk', t(I.ataque)), serie('def', t(I.defesa))]}
          xs={semanas.map((s) => formatarDia(s.dia))}
          rotulo={t(I.porSemana)}
          formatarY={(v) => porCento(v, 0, lingua)}
          classe="semanas"
        />
      ) : (
        <p className="sem-grafico">{t(I.semSemanas)}</p>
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
