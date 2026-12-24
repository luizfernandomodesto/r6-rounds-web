/**
 * Quem entra no site (aceitar, bloquear, remover, ligar a um jogador), os dados que a planilha manda e o registro do
 * que aconteceu. Só administrador chega aqui, e o servidor confere de novo em cada pedido.
 */
import { useCallback, useState } from 'react';
import { Cabeca } from '../../componentes/Cabeca';
import { CAMINHOS } from '../../nucleo/destinos';
import { useT } from '../../nucleo/lingua';
import { Link } from '../../nucleo/rota';
import { pessoas as T } from '../../textos/pessoas';
import { visao as V } from '../../textos/visao';
import { Contas } from './Contas';
import { DadosDaPlanilha } from './DadosDaPlanilha';
import { Registro } from './Registro';

export function Pessoas() {
  const t = useT();
  // cada mudança feita aqui entra no registro: o número faz ele pedir de novo
  const [mudancas, setMudancas] = useState(0);
  const mudou = useCallback(() => setMudancas((n) => n + 1), []);
  return (
    <>
      <Cabeca
        titulo={t(T.titulo)}
        lado={
          <Link className="botao suave" para={CAMINHOS.visao}>
            {t(V.titulo)}
          </Link>
        }
      />
      <div className="pe-grade">
        <div className="pe-coluna">
          <Contas aoMudar={mudou} />
        </div>
        <div className="pe-coluna">
          <DadosDaPlanilha aoMudar={mudou} mudancas={mudancas} />
          <Registro key={mudancas} />
        </div>
      </div>
    </>
  );
}
