import { useT } from '../nucleo/lingua';
import type { Texto } from '../textos/tipos';
import { vods as V } from '../textos/vods';
import { classes } from './classes';
import { IconeChevron } from './Icones';
import { type Ordem, proximoSentido, type Sentido } from './ordem';

export interface TituloComSeta {
  nome: Texto;
  /** No celular, quando o nome inteiro não cabe. */
  curto?: Texto;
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
}

/** Os títulos das colunas de uma lista, com a seta da VODs: o primeiro toque ordena (de A a Z, ou o maior em cima), e o segundo inverte. */
export function TitulosComSeta<Id extends string>({ setas, titulos, ordem, aoOrdenar, classe }: Props<Id>) {
  const t = useT();
  return (
    <div className={classes('com-seta', classe)} role="group" aria-label={t(V.ordem)}>
      {setas.map((id) => {
        const { nome, curto, sentidos, texto = false } = titulos[id];
        const sentido = ordem.id === id ? ordem.sentido : undefined;
        return (
          <div key={id} className={`col-titulo ct-${id}`}>
            <button
              type="button"
              className={sentido}
              aria-label={sentido ? `${t(nome)}, ${t(sentidos[sentido])}` : curto && t(nome)}
              onClick={() => aoOrdenar({ id, sentido: proximoSentido(ordem, id, texto) })}
            >
              <span className={curto && 'so-pc'}>{t(nome)}</span>
              {curto && <span className="so-cel">{t(curto)}</span>}
              <IconeChevron />
            </button>
          </div>
        );
      })}
    </div>
  );
}
