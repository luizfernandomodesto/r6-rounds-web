/** Quando a planilha mandou pela última vez (todos veem) e o aviso de que algo não está entrando (só o administrador). */
import { useEffect, useState } from 'react';
import { formatarDia } from '../../../../shared/painel/src/index.ts';
import { Aviso } from '../../componentes/Estados';
import { avisoDaPlanilha, diaEHora, diaNaLingua, planilhaParou } from '../../nucleo/atualizado';
import { useDados } from '../../nucleo/dados';
import { DADOS_DA_PLANILHA } from '../../nucleo/destinos';
import { useLingua, useT } from '../../nucleo/lingua';
import { Link } from '../../nucleo/rota';
import { useVeAvisos } from '../../nucleo/sessao';
import { comum } from '../../textos/comum';
import { inicio as I } from '../../textos/inicio';
import type { Lingua } from '../../textos/tipos';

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
  const { estado } = useDados();
  const aviso = veAvisos ? avisoDaPlanilha(estado.fase === 'pronto' ? estado.planilha : undefined, conferidaEm, agora) : null;
  if (!aviso) return null;
  const ver = (
    <Link className="link" para={DADOS_DA_PLANILHA}>
      {t(aviso.tipo === 'segurada' ? comum.decidirNaPlanilha : comum.verDadosDaPlanilha)}
    </Link>
  );
  if (aviso.tipo === 'segurada') return <Aviso>{t(comum.planilhaMenor)} {ver}</Aviso>;
  const { dia, hora } = diaEHora(aviso.desde);
  const quando = { dia: diaNaLingua(dia, lingua), hora };
  return aviso.tipo === 'sem_contato' ? <Aviso>{t(comum.planilhaParou, quando)}</Aviso> : <Aviso>{t(comum.planilhaSemEntrar, quando)} {ver}</Aviso>;
}

interface PropsDoRodape {
  conferidaEm: number | null;
  /** A tela não tem o `Selo` no alto: a data aparece aqui também no computador. */
  semSelo?: boolean;
}

/** O pé de toda tela de números: quando eles chegaram (no celular). Os avisos da planilha ficam em People, só para o dono do site. */
export function Rodape({ conferidaEm, semSelo = false }: PropsDoRodape) {
  const t = useT();
  const agora = useAgora();
  const { lingua } = useLingua();
  return (
    <footer className="rodape-pagina">
      <p className="rodape">
        {conferidaEm !== null && <span className={semSelo ? undefined : 'rodape-atual'}>{textoDoAtualizado(t, conferidaEm, agora, lingua)}</span>}
      </p>
    </footer>
  );
}
