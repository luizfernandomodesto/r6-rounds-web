/** Quando a planilha mandou pela última vez (todos veem) e os avisos sobre a planilha (só o administrador). */
import { useEffect, useState } from 'react';
import { type Aviso as AvisoDaLeitura, formatarDia } from '../../../../shared/painel/src/index.ts';
import { Aviso } from '../../componentes/Estados';
import { diaEHora, diaNaLingua, planilhaParou } from '../../nucleo/atualizado';
import { useLingua, useT } from '../../nucleo/lingua';
import { useVeAvisos } from '../../nucleo/sessao';
import { comum } from '../../textos/comum';
import { inicio as I } from '../../textos/inicio';
import type { Lingua } from '../../textos/tipos';

const ABA = { rounds: comum.abaRounds, mapas: comum.abaMapas, eventos: comum.abaEventos } as const;

/** A hora de agora, que anda com a tela aberta. */
export function useAgora(): number {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const relogio = window.setInterval(() => setAgora(Date.now()), 60_000);
    return () => window.clearInterval(relogio);
  }, []);
  return agora;
}

/** "Updated 12/24/26 05:12" ("Atualizado 24/12/26 05:12" em português): no dia de hoje mostra a hora. */
export function textoDoAtualizado(t: ReturnType<typeof useT>, conferidaEm: number, agora: number, lingua: Lingua): string {
  const { dia, hora } = diaEHora(conferidaEm);
  const escrito = diaNaLingua(dia, lingua);
  return dia === diaEHora(agora).dia ? t(comum.atualizadoAs, { dia: escrito, hora }) : t(comum.atualizado, { dia: escrito });
}

/** O alto das telas: do primeiro ao último dia contado e quando a planilha mandou. Em português, dia/mês. */
export function PeriodoEAtualizado({ dias, conferidaEm }: { dias: readonly number[]; conferidaEm: number | null }) {
  const t = useT();
  const { lingua } = useLingua();
  const escrever = (dia: number) => diaNaLingua(formatarDia(dia), lingua);
  return (
    <>
      {dias.length > 0 && t(I.periodo, { inicio: escrever(Math.min(...dias)), fim: escrever(Math.max(...dias)) })} <Selo conferidaEm={conferidaEm} />
    </>
  );
}

export function Selo({ conferidaEm }: { conferidaEm: number | null }) {
  const t = useT();
  const { lingua } = useLingua();
  const agora = useAgora();
  const veAvisos = useVeAvisos();
  if (conferidaEm === null) return null;
  return <span className={veAvisos && planilhaParou(conferidaEm, agora) ? 'atual velho' : 'atual'}>{textoDoAtualizado(t, conferidaEm, agora, lingua)}</span>;
}

export function EnvioParado({ conferidaEm }: { conferidaEm: number | null }) {
  const t = useT();
  const { lingua } = useLingua();
  const agora = useAgora();
  const veAvisos = useVeAvisos();
  if (!veAvisos || !planilhaParou(conferidaEm, agora)) return null;
  const { dia, hora } = diaEHora(conferidaEm!);
  return <Aviso>{t(comum.planilhaParou, { dia: diaNaLingua(dia, lingua), hora })}</Aviso>;
}

interface PropsDoRodape {
  conferidaEm: number | null;
  linhas?: readonly string[];
  avisos?: readonly AvisoDaLeitura[];
  /** A tela não tem o `Selo` no alto: a data aparece aqui também no computador. */
  semSelo?: boolean;
}

/** O pé de toda tela de números: quando chegaram (no celular) e, para o administrador, de onde vêm e o que ficou de fora. */
export function Rodape({ conferidaEm, linhas = [], avisos = [], semSelo = false }: PropsDoRodape) {
  const t = useT();
  const agora = useAgora();
  const { lingua } = useLingua();
  const veAvisos = useVeAvisos();
  return (
    <footer className="rodape-pagina">
      <p className="rodape">
        {veAvisos && <span>{t(comum.fonte)}</span>}
        {conferidaEm !== null && <span className={semSelo ? undefined : 'rodape-atual'}>{textoDoAtualizado(t, conferidaEm, agora, lingua)}</span>}
      </p>
      {veAvisos &&
        linhas.map((l) => (
          <p key={l} className="rodape">
            {l}
          </p>
        ))}
      {veAvisos && avisos.length > 0 && (
        <details className="avisos">
          <summary>{t(comum.avisos, { n: avisos.length })}</summary>
          <p className="nota">{t(comum.avisosSoAdmin)}</p>
          <ul>
            {avisos.map((a, i) => (
              <li key={`${a.codigo}-${i}`}>
                {a.aba && <strong>{t(ABA[a.aba])}: </strong>}
                {a.texto[lingua]}
                {a.linhas && a.linhas.length > 0 && <span className="nota"> {t(comum.linhasDoAviso, { linhas: a.linhas.join(', ') })}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </footer>
  );
}
