import type { ReactNode } from 'react';
import { useT } from '../nucleo/lingua';
import type { Texto } from '../textos/tipos';
import { vods as V } from '../textos/vods';
import { classes } from './classes';
import { IconeChevron } from './Icones';
import { type Ordem, proximoSentido, type Sentido } from './ordem';

export interface TituloComSeta {
  nome: Texto;
  /** Na lista estreita, onde o nome inteiro não cabe. Quem troca um pelo outro é o CSS da lista (`.tc-inteiro` e `.tc-curto`). */
  curto?: Texto;
  /** O que o número é, para quem para o mouse no título. */
  explica?: Texto;
  /** O que cada sentido quer dizer, para o leitor de tela. */
  sentidos: Record<Sentido, Texto>;
  /** Coluna de texto: o primeiro toque ordena de A a Z. */
  texto?: boolean;
}

interface Props<Id extends string> {
  setas: readonly Id[];
  titulos: Readonly<Record<Id, TituloComSeta>>;
  ordem: Ordem;
  aoOrdenar: (o: Ordem) => void;
  classe: string;
  /** O que vai em cima dos títulos, na mesma grade deles. */
  antes?: ReactNode;
}

/** Os títulos das colunas de uma lista, com a seta da VODs: o primeiro toque ordena (de A a Z, ou o maior em cima), e o segundo inverte. */
export function TitulosComSeta<Id extends string>({ setas, titulos, ordem, aoOrdenar, classe, antes }: Props<Id>) {
  const t = useT();
  return (
    <div className={classes('com-seta', classe)} role="group" aria-label={t(V.ordem)}>
      {antes}
      {setas.map((id) => {
        const { nome, curto, explica, sentidos, texto = false } = titulos[id];
        const sentido = ordem.id === id ? ordem.sentido : undefined;
        return (
          <div key={id} className={`col-titulo ct-${id}`}>
            <button
              type="button"
              className={sentido}
              title={explica && t(explica)}
              aria-label={sentido ? `${t(nome)}, ${t(sentidos[sentido])}` : curto && t(nome)}
              onClick={() => aoOrdenar({ id, sentido: proximoSentido(ordem, id, texto) })}
            >
              <span className={curto && 'tc-inteiro'}>{t(nome)}</span>
              {curto && <span className="tc-curto">{t(curto)}</span>}
              <IconeChevron />
            </button>
          </div>
        );
      })}
    </div>
  );
}
