import { useState } from 'react';
import { lerDataDigitada, mostrarData } from '../nucleo/datas';
import { useT } from '../nucleo/lingua';
import { filtros as F } from '../textos/filtros';
import { classes } from './classes';

/** Uma data escrita como na planilha (mês/dia/ano). Vale ao sair do campo ou com Enter. */
function CampoDeData({ rotulo, valor, aoMudar }: { rotulo: string; valor: string; aoMudar: (iso: string) => void }) {
  const t = useT();
  const [texto, setTexto] = useState(() => mostrarData(valor));
  const [errado, setErrado] = useState(false);
  // o valor mudou por fora (limpar filtros, voltar do navegador): o campo acompanha
  const [visto, setVisto] = useState(valor);
  if (visto !== valor) {
    setVisto(valor);
    setTexto(mostrarData(valor));
    setErrado(false);
  }
  const aplicar = () => {
    const iso = lerDataDigitada(texto);
    setErrado(iso === null);
    if (iso !== null && iso !== valor) aoMudar(iso);
  };
  return (
    <label className={classes('data', errado && 'campo-errado')}>
      <span>{rotulo}</span>
      <input
        inputMode="numeric"
        placeholder={t(F.formatoDaData)}
        value={texto}
        aria-invalid={errado || undefined}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={aplicar}
        onKeyDown={(e) => {
          if (e.key === 'Enter') aplicar();
        }}
      />
      {errado && <small role="alert">{t(F.dataErrada)}</small>}
    </label>
  );
}

export function Datas({ inicio, fim, aoMudar }: { inicio: string; fim: string; aoMudar: (parte: { inicio?: string; fim?: string }) => void }) {
  const t = useT();
  return (
    <div className={classes('datas', !inicio && !fim && 'sem-data')}>
      <CampoDeData rotulo={t(F.de)} valor={inicio} aoMudar={(v) => aoMudar({ inicio: v })} />
      <CampoDeData rotulo={t(F.ate)} valor={fim} aoMudar={(v) => aoMudar({ fim: v })} />
    </div>
  );
}
