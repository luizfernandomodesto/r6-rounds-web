/** Quando a planilha mandou pela última vez, o aviso de envio parado e os avisos da leitura (só o administrador). */
import { useEffect, useState } from 'react';
import type { Aviso as AvisoDaLeitura } from '../../../../shared/painel/src/index.ts';
import { Aviso } from '../../componentes/Estados';
import { diaEHora, planilhaParou } from '../../nucleo/atualizado';
import { useLingua, useT } from '../../nucleo/lingua';
import { useEu } from '../../nucleo/sessao';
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
  if (conferidaEm === null) return null;
  return <span className={planilhaParou(conferidaEm, agora) ? 'atual velho' : 'atual'}>{textoDoAtualizado(t, conferidaEm, agora)}</span>;
}

export function EnvioParado({ conferidaEm }: { conferidaEm: number | null }) {
  const t = useT();
  const agora = useAgora();
  if (!planilhaParou(conferidaEm, agora)) return null;
  return <Aviso>{t(comum.planilhaParou, diaEHora(conferidaEm!))}</Aviso>;
}

/** O pé de toda tela de números: de onde vêm, quando chegaram (no celular) e o que mais a tela precisar dizer. */
export function Rodape({ conferidaEm, linhas = [], avisos = [] }: { conferidaEm: number | null; linhas?: readonly string[]; avisos?: readonly AvisoDaLeitura[] }) {
  const t = useT();
  const agora = useAgora();
  const { lingua } = useLingua();
  const { pessoa } = useEu();
  return (
    <footer className="rodape-pagina">
      <p className="rodape">
        <span>{t(comum.fonte)}</span>
        {conferidaEm !== null && <span className="rodape-atual">{textoDoAtualizado(t, conferidaEm, agora)}</span>}
      </p>
      {linhas.map((l) => (
        <p key={l} className="rodape">
          {l}
        </p>
      ))}
      {pessoa.papel === 'admin' && avisos.length > 0 && (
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
