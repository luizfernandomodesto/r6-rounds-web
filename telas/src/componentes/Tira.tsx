import { classes } from './classes';

export interface ItemDaTira {
  chave: string | number;
  /** W, L ou T: a cor. */
  resultado: 'W' | 'L' | 'T';
  letra: string;
  /** O que o leitor de tela lê (e a dica): mapa, adversário, dia e resultado. */
  descricao: string;
}

/** A tira dos últimos scrims: do mais antigo (esquerda) ao mais novo (direita). */
export const Tira = ({ itens, classe }: { itens: readonly ItemDaTira[]; classe?: string }) => (
  <ol className={classes('tira', classe)}>
    {itens.map((i) => (
      <li key={i.chave} className={`t-${i.resultado}`} title={i.descricao}>
        <span className="so-leitor">{i.descricao}</span>
        <span aria-hidden="true">{i.letra}</span>
      </li>
    ))}
  </ol>
);
