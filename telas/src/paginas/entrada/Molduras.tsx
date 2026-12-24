/**
 * As duas molduras de antes de entrar. Nada do time aparece aqui, nem o nome nem a logo (pedido do analista): só a logo
 * do jogo.
 */
import { type ReactNode, useEffect } from 'react';
import { Idioma } from '../../componentes/Idioma';
import { LogoR6 } from '../../componentes/LogoR6';
import { Tema } from '../../componentes/Tema';
import { useT } from '../../nucleo/lingua';
import { entrada as E } from '../../textos/entrada';

function useTelaDeEntrada(classe: 'pg-entrar' | 'pg-espera', titulo: string) {
  useEffect(() => {
    document.body.classList.add(classe);
    return () => document.body.classList.remove(classe);
  }, [classe]);
  useEffect(() => {
    document.title = titulo;
  }, [titulo]);
}

/** Entrar, pedir acesso e o primeiro administrador: a logo do jogo de um lado e o formulário do outro. */
export function TelaDividida({ titulo, children }: { titulo: string; children: ReactNode }) {
  const t = useT();
  useTelaDeEntrada('pg-entrar', titulo);
  return (
    <main id="conteudo">
      <div className="entrar">
        <section className="principal en-arte">
          <LogoR6 className="en-logo" />
          <h1>{t(E.chamada)}</h1>
        </section>
        <section className="en-form">
          <div className="en-topo">
            <Idioma />
            <Tema />
          </div>
          <div className="en-caixa">{children}</div>
        </section>
      </div>
    </main>
  );
}

/** Uma resposta só no meio da tela: esperando, bloqueada, senha nova, site sem resposta. */
export function TelaSozinha({ titulo, icone, children }: { titulo: string; icone: ReactNode; children: ReactNode }) {
  useTelaDeEntrada('pg-espera', titulo);
  return (
    <main id="conteudo">
      <div className="espera">
        <div className="en-topo">
          <Idioma />
          <Tema />
        </div>
        <section className="cartao espera-caixa">
          <span className="espera-ic" aria-hidden="true">
            {icone}
          </span>
          <h1>{titulo}</h1>
          {children}
        </section>
      </div>
    </main>
  );
}
