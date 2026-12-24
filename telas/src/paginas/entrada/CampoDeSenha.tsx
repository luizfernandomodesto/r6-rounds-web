import { type ComponentProps, useState } from 'react';
import { Campo } from '../../componentes/Campo';
import { useT } from '../../nucleo/lingua';
import { entrada as E } from '../../textos/entrada';

/** Senha com o botão "Mostrar" dentro da caixa. */
export function CampoDeSenha(props: Omit<ComponentProps<typeof Campo>, 'type' | 'dentro'>) {
  const t = useT();
  const [mostrar, setMostrar] = useState(false);
  return (
    <Campo
      {...props}
      type={mostrar ? 'text' : 'password'}
      autoCapitalize="none"
      spellCheck={false}
      dentro={
        <button type="button" aria-pressed={mostrar} onClick={() => setMostrar((m) => !m)}>
          {mostrar ? t(E.esconder) : t(E.mostrar)}
        </button>
      }
    />
  );
}
