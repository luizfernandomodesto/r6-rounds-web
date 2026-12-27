import { bombCurto, conversaoDeOpk } from '../../../../shared/painel/src/index.ts';
import { IconeChevron } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import { Par } from '../../componentes/Par';
import type { Coluna } from '../../componentes/Tabela';
import { WinrateDaStrat } from '../../componentes/WinrateDaStrat';
import { useLingua, useT } from '../../nucleo/lingua';
import { strats as T } from '../../textos/strats';
import { tabelas } from '../../textos/tabelas';
import type { Strat } from './contas';

interface Opcoes {
  /** O mapa da página; sem ele, cada linha diz o seu. */
  mapa: string;
  /** A chave da strat aberta. */
  aberta: string;
  /** Tocar numa strat; sem isto, ela não abre. */
  aoTocar: ((botao: HTMLElement, s: Strat) => void) | undefined;
  /** As melhores e as piores já têm um mínimo de rounds: a winrate delas sempre tem cor. */
  sempreComCor?: boolean;
}

/** As colunas de toda tabela de strats, na ordem do analista: a strat, quantas vezes foi feita, ganhos, perdidos, winrate e os primeiros duelos. */
export function useColunas({ mapa, aberta, aoTocar, sempreComCor = false }: Opcoes) {
  const t = useT();
  const { lingua } = useLingua();
  const nome: Coluna<Strat> = {
    id: 'strat',
    titulo: t(T.strat),
    valor: (s) => s.strat,
    celula: (s) => {
      const dentro = (
        <>
          <Miniatura mapa={s.mapa} />
          <span>
            <b>{s.strat}</b>
            <small>
              {!mapa && `${s.mapa}, `}
              {bombCurto(s.bomb) || t(T.semBomb)}
            </small>
          </span>
        </>
      );
      return aoTocar ? (
        <button type="button" className="strat-bt" aria-expanded={aberta === s.chave} onClick={(e) => aoTocar(e.currentTarget, s)}>
          {dentro}
          <IconeChevron />
        </button>
      ) : (
        <span className="strat-bt linha-item">{dentro}</span>
      );
    },
  };
  const numeros: Coluna<Strat>[] = [
    { id: 'vezes', titulo: t(T.vezes), valor: (s) => s.vezes, celula: (s) => s.vezes, classe: 'c-vezes' },
    { id: 'w', titulo: t(tabelas.vitorias), valor: (s) => s.w, celula: (s) => s.w, classe: 'c-w' },
    { id: 'l', titulo: t(tabelas.derrotas), valor: (s) => s.l, celula: (s) => s.l, classe: 'c-l' },
    {
      id: 'winrate',
      titulo: t(T.winrate),
      // sem nenhum resultado, depois de todas
      valor: (s) => (s.w + s.l === 0 ? -1 : s.winPctDecididos),
      celula: (s) => <WinrateDaStrat s={s} sempreComCor={sempreComCor} />,
      classe: 'p',
    },
    {
      id: 'duelos',
      titulo: t(T.duelos),
      // pela porcentagem de OPK; sem nenhum primeiro duelo, depois de todas
      valor: (s) => conversaoDeOpk(s.geral) ?? -1,
      celula: (s) => <Par ganhos={s.geral.opk} perdidos={s.geral.opd} porcento={lingua} />,
      classe: 'c-duelos',
    },
  ];
  return { nome, numeros };
}
