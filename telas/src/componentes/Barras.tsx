import { createPortal } from 'react-dom';
import { useLingua, useT } from '../nucleo/lingua';
import { inicio as I } from '../textos/inicio';
import { classes } from './classes';
import { Dica, useDica } from './Dica';
import { textoDaParte } from './partes';

/** Barra fina de 0 a 100%. */
export const Trilho = ({ valor, cor }: { valor: number; cor?: 'bom' | 'ruim' | 'atk' | 'def' | undefined }) => (
  <span className={classes('trilho', cor)} aria-hidden="true">
    <i style={{ width: `${(Math.max(0, Math.min(1, valor)) * 100).toFixed(1)}%` }} />
  </span>
);

export interface ParteDaBarra {
  /** A classe que dá a cor. */
  cor: string;
  nome: string;
  v: number;
}

/**
 * Uma barra dividida em cores: o mouse (ou o dedo) numa cor mostra o nome e a porcentagem dela, e as outras clareiam. `total`: de
 * quanto é a porcentagem, quando não é a soma das partes (o winrate do mapa conta também o scrim sem placar).
 */
export function BarraDividida({ partes, classe, casas = 0, total }: { partes: readonly ParteDaBarra[]; classe: string; casas?: number; total?: number }) {
  const { lingua } = useLingua();
  const { dica, abrir, fechar } = useDica();
  const comValor = partes.filter((p) => p.v > 0);
  // o balão guarda só o nome da cor: a conta é a de agora, e ele some junto com a cor
  const ativa = dica && comValor.find((p) => p.nome === dica.texto);
  const de = total || partes.reduce((s, p) => s + p.v, 0);
  return (
    <span className={classes('dividida', classe)} aria-hidden="true">
      {comValor.map((p) => {
        const mostrar = (e: { currentTarget: HTMLElement }) => {
          if (ativa !== p) abrir(e.currentTarget, p.nome);
        };
        // também no movimento: rolar a página fecha o balão com o mouse ainda na cor
        return (
          <span key={p.cor} className="parte" style={{ flex: p.v }} onPointerEnter={mostrar} onPointerMove={mostrar} onPointerLeave={fechar} onClick={mostrar}>
            <i className={classes(p.cor, ativa && ativa !== p && 'apagada')} />
          </span>
        );
      })}
      {createPortal(<Dica dica={ativa ? { alvo: dica.alvo, texto: textoDaParte(ativa.nome, ativa.v / de, casas, lingua) } : null} />, document.body)}
    </span>
  );
}

/** Vitórias, empates e derrotas numa barra só. `total`: todos os scrims, os do winrate escrito ao lado. */
export function BarraWDL({ w, d, l, total }: { w: number; d: number; l: number; total: number }) {
  const t = useT();
  return (
    <BarraDividida
      classe="wdl-barra"
      casas={1}
      total={total}
      partes={[
        { cor: 'w', nome: t(I.vitoria), v: w },
        { cor: 'd', nome: t(I.empate), v: d },
        { cor: 'l', nome: t(I.derrota), v: l },
      ]}
    />
  );
}

/** Diferença para a média do time: seta, valor e cor. `texto` recebe a diferença sem sinal. */
export function Diferenca({ valor, media, texto, menorQue = 0.005 }: { valor: number; media: number; texto: (quanto: number) => string; menorQue?: number }) {
  if (Math.abs(valor - media) < menorQue) return <span className="dif igual">=</span>;
  const acima = valor > media;
  return (
    <span className={classes('dif', acima ? 'bom' : 'ruim')}>
      <span aria-hidden="true">{acima ? '\u25b2' : '\u25bc'}</span>
      <span className="so-leitor">{acima ? '+' : '-'}</span> {texto(Math.abs(valor - media))}
    </span>
  );
}
