import { kd } from '../../../shared/painel/src/valores.ts';
import { numero } from '../nucleo/formatos';
import { useLingua } from '../nucleo/lingua';

/** O K/D com as kills e as mortes ao lado: "2.50 (10 / 4)". Pedido do analista: kills e mortes nunca ocupam colunas próprias. Sem nenhuma das duas, "-". */
export function Kd({ kills, mortes }: { kills: number; mortes: number }) {
  const { lingua } = useLingua();
  if (kills + mortes === 0) return <>-</>;
  return (
    <span className="kd">
      {numero(kd(kills, mortes), 2, lingua)} <small>{`(${kills} / ${mortes})`}</small>
    </span>
  );
}
