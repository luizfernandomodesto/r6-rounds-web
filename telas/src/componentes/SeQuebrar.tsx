import { Component, type ReactNode } from 'react';
import { useT } from '../nucleo/lingua';
import { comum } from '../textos/comum';
import { Botao } from './Botao';
import { Vazio } from './Estados';

/** Um defeito numa tela nunca deixa a página em branco: aparece o aviso e o botão de recarregar. */
export class SeQuebrar extends Component<{ children: ReactNode }, { quebrou: boolean }> {
  override state = { quebrou: false };

  static getDerivedStateFromError() {
    return { quebrou: true };
  }

  override render() {
    return this.state.quebrou ? <Quebrou /> : this.props.children;
  }
}

function Quebrou() {
  const t = useT();
  return (
    <main role="alert">
      <Vazio titulo={t(comum.quebrou)} acao={<Botao onClick={() => window.location.reload()}>{t(comum.recarregar)}</Botao>} />
    </main>
  );
}
