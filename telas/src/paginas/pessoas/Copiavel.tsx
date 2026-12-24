/** Um segredo que aparece uma vez só (link de senha, senha da planilha), com o botão de copiar. */
import { useState } from 'react';
import { Janela } from '../../componentes/Janela';
import { useT } from '../../nucleo/lingua';
import { comum } from '../../textos/comum';
import { pessoas as T } from '../../textos/pessoas';

export function Copiavel({ titulo, texto, valor, aoFechar }: { titulo: string; texto: string; valor: string | null; aoFechar: () => void }) {
  const t = useT();
  const [copiado, setCopiado] = useState<string | null>(null);
  return (
    <Janela
      aberta={valor !== null}
      titulo={titulo}
      confirmar={t(valor !== null && copiado === valor ? T.copiado : T.copiar)}
      fechar={t(comum.fechar)}
      aoConfirmar={() => {
        if (valor === null) return;
        // sem permissão de copiar, o texto continua à vista e selecionado para copiar à mão
        void navigator.clipboard.writeText(valor).then(
          () => setCopiado(valor),
          () => undefined,
        );
      }}
      aoFechar={aoFechar}
    >
      <p>{texto}</p>
      {valor !== null && <input className="pe-segredo" readOnly value={valor} aria-label={titulo} onFocus={(e) => e.target.select()} />}
    </Janela>
  );
}
