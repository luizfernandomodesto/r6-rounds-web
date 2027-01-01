import { useMemo } from 'react';
import { logoCompleta, TIMES_DA_LIGA } from '../../componentes/times';
import { useT } from '../../nucleo/lingua';
import { useLogos, useTeamDisplayName } from '../../nucleo/logos';
import { useTema } from '../../nucleo/tema';
import { vods as V } from '../../textos/vods';
import type { ControleDeVods } from './ColunaDeVod';
import { marcar, opcoesDaColuna } from './vods';

/** As logos dos times da liga: tocar numa é o mesmo que marcar a caixinha do time na coluna Opponent. */
export function TimesDaLiga({ controle }: { controle: ControleDeVods }) {
  const t = useT();
  const nomeDe = useTeamDisplayName();
  const tema = useTema();
  const { enviadas } = useLogos();
  const { lista, nomes, escolha, mudar } = controle;
  const marcados = escolha.filtros.adv ?? [];
  // só dá para tocar no time que aparece na coluna com os outros filtros ligados
  const comScrim = useMemo(() => new Set(opcoesDaColuna(lista, escolha, 'adv', nomes).map((o) => o.chave)), [lista, escolha, nomes]);
  return (
    <div className="vod-times" role="group" aria-label={t(V.timesDaLiga)}>
      {TIMES_DA_LIGA.map(({ nome }) => {
        const chave = nome.toLowerCase();
        return (
          <button
            key={nome}
            type="button"
            title={nomeDe(nome)}
            aria-label={nomeDe(nome)}
            aria-pressed={marcados.includes(chave)}
            disabled={!comScrim.has(chave)}
            onClick={() => mudar({ filtros: { ...escolha.filtros, adv: marcar(marcados, chave) } })}
          >
            <img src={logoCompleta(nome, enviadas)[tema]} alt="" width={44} height={33} decoding="async" />
          </button>
        );
      })}
    </div>
  );
}
