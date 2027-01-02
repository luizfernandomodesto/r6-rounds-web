/** O que pede atenção na coleta dos stats, numa frase: na tela deles e no quadro de People. Só administrador. */
import type { ReactNode } from 'react';
import type { AvisoDosStats } from '../../../../shared/stats.ts';
import { Aviso } from '../../componentes/Estados';
import { diaEHoraNaLingua } from '../../nucleo/atualizado';
import { useLingua, useT } from '../../nucleo/lingua';
import { statsPage as T } from '../../textos/statsPage';

const FRASES = { pausada: T.pausada, recusada: T.recusada, atrasada: T.atrasada } as const;

/** `acao`: o botão ou o link que resolve. */
export function AvisoDaColeta({ aviso, conferidaEm, acao }: { aviso: AvisoDosStats; conferidaEm: number | null; acao?: ReactNode }) {
  const t = useT();
  const { lingua } = useLingua();
  const ultima = conferidaEm === null ? { dia: '-', hora: '' } : diaEHoraNaLingua(conferidaEm, lingua);
  return (
    <Aviso>
      {t(FRASES[aviso], ultima)} {acao}
    </Aviso>
  );
}
