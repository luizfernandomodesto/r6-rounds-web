/** Como está a sincronização das partidas oficiais, numa frase: na tela delas e no quadro de People. Só administrador. */
import type { ReactNode } from 'react';
import type { FalhaDoColetor, SituacaoDaSincronizacao } from '../../../../shared/partidas.ts';
import { Aviso } from '../../componentes/Estados';
import { diaEHora } from '../../nucleo/atualizado';
import { useT } from '../../nucleo/lingua';
import { partidas as T } from '../../textos/partidas';
import type { Texto } from '../../textos/tipos';

const MOTIVOS: Record<FalhaDoColetor, Texto> = {
  rede: T.falhaRede, http: T.falhaHttp, negado: T.falhaNegado, formato: T.falhaFormato, vazia: T.falhaVazia, encolheu: T.falhaEncolheu, invalidas: T.falhaInvalidas, interno: T.falhaInterno,
};

export function useFraseDaSincronizacao(): (s: SituacaoDaSincronizacao) => string {
  const t = useT();
  return ({ fase, sucessoEm, falha, pausa, faltam }) => {
    const ultima = sucessoEm === null ? { dia: '', hora: '' } : diaEHora(sucessoEm);
    switch (fase) {
      case 'sem_chave':
        return t(T.semChave);
      case 'sem_filtro':
        return t(T.semFiltro);
      case 'nunca':
        return t(T.nunca);
      case 'filtro_novo':
        return t(T.filtroNovo);
      case 'em_dia':
        return t(T.emDia, ultima);
      case 'carregando':
        return t(T.carregando, { n: faltam, ...ultima });
      case 'atrasada':
        return t(T.atrasada, ultima);
      case 'pausada':
        return pausa ? t(pausa.desfez ? T.pausadaPorDesfazer : T.pausada, { quem: pausa.quem, ...diaEHora(pausa.quando) }) : '';
      case 'parcial':
      case 'falhou': {
        if (!falha) return '';
        const motivo = t(MOTIVOS[falha.codigo]);
        const comHttp = falha.http === null ? motivo : `${t(T.comCodigo, { motivo: motivo.replace(/\.$/, ''), n: falha.http })}.`;
        const quando = { ...diaEHora(falha.quando), motivo: comHttp };
        return `${fase === 'parcial' ? t(T.parcial, { ...quando, n: faltam }) : t(T.falhou, quando)}${sucessoEm === null ? '' : ` ${t(T.ultimaBoa, ultima)}`}`;
      }
    }
  };
}

/** Pausada de propósito não é um problema: só as outras ganham a cor do aviso. */
export const pedeAtencao = ({ fase }: SituacaoDaSincronizacao): boolean => fase === 'falhou' || fase === 'parcial' || fase === 'atrasada';

/** `acao`: o botão ou o link que resolve. */
export function AvisoDaSincronizacao({ situacao, acao }: { situacao: SituacaoDaSincronizacao; acao?: ReactNode }) {
  const frase = useFraseDaSincronizacao()(situacao);
  if (pedeAtencao(situacao)) {
    return (
      <Aviso>
        {frase} {acao}
      </Aviso>
    );
  }
  return (
    <div className="aviso-adm po-sinc" role="status">
      <p>{frase}</p>
      {acao}
    </div>
  );
}
