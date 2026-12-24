/** As duas molduras de antes de entrar. Nada de dado do time aparece aqui: a arte é desenho fixo do site. */
import { type ReactNode, useEffect } from 'react';
import { Marca } from '../../componentes/Icones';
import { Idioma } from '../../componentes/Idioma';
import { Miniatura } from '../../componentes/Miniatura';
import { useT } from '../../nucleo/lingua';
import { MARCA } from '../../planilha/nomes';
import { entrada as E } from '../../textos/entrada';

const ARTE = ['Bank', 'Chalet', 'Fortress', 'Club', 'Villa', 'Labs'] as const;

function useTelaDeEntrada(classe: 'pg-entrar' | 'pg-espera', titulo: string) {
  useEffect(() => {
    document.body.classList.add(classe);
    return () => document.body.classList.remove(classe);
  }, [classe]);
  useEffect(() => {
    document.title = `${titulo} · ${MARCA}`;
  }, [titulo]);
}

/** Entrar, pedir acesso e o primeiro administrador: a arte de um lado e o formulário do outro. */
export function TelaDividida({ titulo, children }: { titulo: string; children: ReactNode }) {
  const t = useT();
  useTelaDeEntrada('pg-entrar', titulo);
  return (
    <main id="conteudo">
      <div className="entrar">
        <section className="principal en-arte">
          <div className="logo claro">
            <Marca />
            <span>{MARCA}</span>
          </div>
          <div className="en-meio">
            <h1>{t(E.chamada)}</h1>
          </div>
          <ul className="arte" aria-hidden="true">
            {ARTE.map((nome) => (
              <li key={nome}>
                <Miniatura mapa={nome} tamanho="arte-mapa" />
                <span>{nome}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="en-form">
          <div className="en-topo">
            <Idioma />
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
          <span className="logo">
            <Marca />
            <span>{MARCA}</span>
          </span>
          <Idioma />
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
