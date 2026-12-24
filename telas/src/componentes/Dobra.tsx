import { type ReactNode, useId, useState } from 'react';
import { classes } from './classes';
import { IconeChevron } from './Icones';

interface Props {
  titulo: string;
  classe?: string;
  /** Para um atalho da página rolar até aqui. */
  id?: string;
  children: ReactNode;
  /** Ao lado do título (a legenda do gráfico, por exemplo). */
  extra?: ReactNode;
  /** No celular, começa aberto? No computador fica sempre aberto. */
  aberto?: boolean;
  /** Uma linha que aparece no celular com o cartão fechado. */
  resumo?: ReactNode;
  icone?: ReactNode;
  /** Quando muda para um valor não vazio, o cartão abre (outra parte da tela mandou ver este). */
  abrirCom?: unknown;
}

/** Cartão que no celular abre com um toque. */
export function Dobra({ titulo, classe, id: ancora, children, extra, aberto = false, resumo, icone, abrirCom }: Props) {
  const id = `dobra${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [ligado, setLigado] = useState(aberto);
  // ajusta o estado durante a própria renderização (jeito do React para reagir a uma mudança de propriedade)
  const [vistoAbrir, setVistoAbrir] = useState(abrirCom);
  if (abrirCom !== vistoAbrir) {
    setVistoAbrir(abrirCom);
    if (abrirCom) setLigado(true);
  }
  return (
    <section className={classes('cartao', 'dobra', classe)} id={ancora}>
      <input type="checkbox" className="dobra-cx" id={id} checked={ligado} onChange={(e) => setLigado(e.target.checked)} />
      <div className="cab">
        <h2>
          <label htmlFor={id}>
            {icone && (
              <span className="dobra-ic" aria-hidden="true">
                {icone}
              </span>
            )}
            <span className="dobra-t">
              {titulo}
              {resumo && <span className="resumo">{resumo}</span>}
            </span>
            <IconeChevron />
          </label>
        </h2>
        {extra}
      </div>
      <div className="dobra-corpo">{children}</div>
    </section>
  );
}
