/** O filtro de tier do adversário: todos (o padrão) ou um ou mais escolhidos nas caixinhas. */
import { alternarTier, type FiltrosComuns, SEM_FILTRO, type NumeroDoTier, tiersMarcados } from '../nucleo/filtros';
import { useT } from '../nucleo/lingua';
import { filtros as F } from '../textos/filtros';
import { Caixinha } from './Caixinha';
import { classes } from './classes';
import { IconeChevron } from './Icones';
import { useBalao } from './useBalao';

const TIERS: readonly NumeroDoTier[] = [1, 2, 3];
type Tiers = FiltrosComuns['tiers'];

/** "All Tiers", "Tier 1" ou "Tiers 1, 2"; `padrao` = nada foi mudado. */
export function useTiersEmPalavras(tiers: Tiers): { texto: string; padrao: boolean } {
  const t = useT();
  const marcados = tiersMarcados(tiers);
  if (marcados.length) return { texto: marcados.length === 1 ? t(F.tierN, { n: marcados[0]! }) : t(F.tiersVarios, { lista: marcados.join(', ') }), padrao: false };
  // "?tiers=0" só chega por um link: nenhum tier
  const todos = tiers.every(Boolean);
  return { texto: t(todos ? F.todosOsTiers : F.nenhumTier), padrao: todos };
}

export function ListaDeTiers({ tiers, aoMudar, aoFechar }: { tiers: Tiers; aoMudar: (m: Partial<FiltrosComuns>) => void; aoFechar?: () => void }) {
  const t = useT();
  const marcados = tiersMarcados(tiers);
  const todos = tiers.every(Boolean);
  return (
    <div className="adv mapas-lista">
      <button
        type="button"
        className={classes('adv-item', todos && 'ligado')}
        aria-pressed={todos}
        onClick={() => {
          aoMudar({ tiers: SEM_FILTRO.tiers });
          aoFechar?.();
        }}
      >
        {t(F.todosOsTiers)}
      </button>
      <ul>
        {TIERS.map((n) => (
          <li key={n}>
            <Caixinha marcada={marcados.includes(n)} texto={t(F.tierN, { n })} aoMudar={() => aoMudar({ tiers: alternarTier(tiers, n) })} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** No computador: um botão que abre a lista num balão. Com um adversário escolhido o tier não conta, e o botão fica desligado. */
export function EscolhaDeTier({ tiers, aoMudar, desligada }: { tiers: Tiers; aoMudar: (m: Partial<FiltrosComuns>) => void; desligada: boolean }) {
  const t = useT();
  const { texto, padrao } = useTiersEmPalavras(tiers);
  const { aberto, alternar, fechar, caixa, botao } = useBalao<HTMLSpanElement>();
  return (
    <span className="escolha adv-escolha tier-escolha" ref={caixa}>
      <button
        type="button"
        ref={botao}
        className={classes('escolha-bt', !padrao && !desligada && 'ligado')}
        aria-expanded={aberto && !desligada}
        aria-label={`${t(F.tier)}: ${texto}`}
        disabled={desligada}
        onClick={alternar}
      >
        <span>{texto}</span>
        <IconeChevron />
      </button>
      {aberto && !desligada && (
        <div className="balao">
          <ListaDeTiers tiers={tiers} aoMudar={aoMudar} aoFechar={fechar} />
        </div>
      )}
    </span>
  );
}
