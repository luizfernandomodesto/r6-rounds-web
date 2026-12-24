/** Quando a planilha mandou pela última vez (todos veem) e os avisos sobre a planilha (só o administrador). */
import { useEffect, useState } from 'react';
import type { Aviso as AvisoDaLeitura } from '../../../../shared/painel/src/index.ts';
import { Aviso } from '../../componentes/Estados';
import { diaEHora, planilhaParou } from '../../nucleo/atualizado';
import { useLingua, useT } from '../../nucleo/lingua';
import { useVeAvisos } from '../../nucleo/sessao';
import { comum } from '../../textos/comum';

const ABA = { rounds: comum.abaRounds, mapas: comum.abaMapas, eventos: comum.abaEventos } as const;

function useAgora(): number {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const relogio = window.setInterval(() => setAgora(Date.now()), 60_000);
    return () => window.clearInterval(relogio);
  }, []);
  return agora;
}

/** "Updated 12/24/26 05:12": no dia de hoje mostra a hora. */
export function textoDoAtualizado(t: ReturnType<typeof useT>, conferidaEm: number, agora: number): string {
  const q = diaEHora(conferidaEm);
  return q.dia === diaEHora(agora).dia ? t(comum.atualizadoAs, q) : t(comum.atualizado, { dia: q.dia });
}

export function Selo({ conferidaEm }: { conferidaEm: number | null }) {
  const t = useT();
  const agora = useAgora();
  const veAvisos = useVeAvisos();
  if (conferidaEm === null) return null;
  return <span className={veAvisos && planilhaParou(conferidaEm, agora) ? 'atual velho' : 'atual'}>{textoDoAtualizado(t, conferidaEm, agora)}</span>;
}

export function EnvioParado({ conferidaEm }: { conferidaEm: number | null }) {
  const t = useT();
  const agora = useAgora();
  const veAvisos = useVeAvisos();
  if (!veAvisos || !planilhaParou(conferidaEm, agora)) return null;
  return <Aviso>{t(comum.planilhaParou, diaEHora(conferidaEm!))}</Aviso>;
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
        {conferidaEm !== null && <span className={semSelo ? undefined : 'rodape-atual'}>{textoDoAtualizado(t, conferidaEm, agora)}</span>}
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
