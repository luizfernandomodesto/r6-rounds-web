/** Um filtro de uma tela com as opções em grupos e com foto: de várias (os bombs), com caixinhas, ou de uma só (o jogador e o operador em Duels). */
import type { ReactNode } from 'react';
import { Caixinha } from './Caixinha';
import type { Opcao } from './Campo';
import { classes } from './classes';
import { UmDito } from './Ditos';
import { IconeChevron } from './Icones';
import { comOuSem, estaMarcada } from './marcadas';
import { useBalao } from './useBalao';

/** Opções debaixo de um título (o mapa, com a foto). Sem nome, só a lista. */
export interface GrupoDeOpcoes {
  nome: string;
  imagem?: ReactNode;
  opcoes: readonly Opcao[];
}

export interface FiltroDeVarios {
  /** O nome no endereço. */
  id: string;
  rotulo: string;
  /** As marcadas, separadas por vírgula. "" é o padrão: todas. */
  valor: string;
  /** O que está escolhido, em palavras. */
  texto: string;
  /** A foto do que está escolhido, quando é um jogador ou um operador só. */
  imagem?: ReactNode;
  /** Só uma por vez: tocar escolhe e fecha. Em lista, ou em grade (nomes curtos com a logo). */
  umaSo?: 'lista' | 'grade';
  /** O nome do padrão ("All Bombsites"). */
  todos: string;
  grupos: readonly GrupoDeOpcoes[];
  aoMudar: (v: string) => void;
}

/** Na folha de filtros a lista abre embaixo do botão: a do último filtro abriria atrás dos botões do pé. */
const aVista = (e: HTMLElement | null) => {
  if (e?.closest('.folha')) e.scrollIntoView({ block: 'nearest' });
};

export function ListaDeVarios({ filtro, aoFechar }: { filtro: FiltroDeVarios; aoFechar?: () => void }) {
  const lista = filtro.grupos.flatMap((g) => g.opcoes.map((o) => o.valor));
  const nenhuma = filtro.valor === '';
  return (
    <div className={classes('adv', 'varios', filtro.umaSo)} ref={aVista}>
      <button
        type="button"
        className={classes('adv-item', nenhuma && 'ligado')}
        aria-pressed={nenhuma}
        onClick={() => {
          filtro.aoMudar('');
          aoFechar?.();
        }}
      >
        {filtro.todos}
      </button>
      <div className="adv-listas">
        {filtro.grupos.map((g) => (
          <div key={g.nome || g.opcoes[0]?.valor} role="group" aria-label={g.nome || filtro.rotulo}>
            {g.nome && (
              <h3>
                {g.imagem}
                {g.nome}
              </h3>
            )}
            <ul>
              {g.opcoes.map((o) => (
                <li key={o.valor}>
                  {filtro.umaSo ? (
                    <button
                      type="button"
                      className={classes('adv-item', 'com-imagem', filtro.valor === o.valor && 'ligado')}
                      aria-pressed={filtro.valor === o.valor}
                      onClick={() => {
                        filtro.aoMudar(o.valor);
                        aoFechar?.();
                      }}
                    >
                      {o.imagem}
                      <span>{o.nome}</span>
                    </button>
                  ) : (
                    <Caixinha marcada={estaMarcada(filtro.valor, o.valor)} texto={o.nome} imagem={o.imagem} aoMudar={() => filtro.aoMudar(comOuSem(filtro.valor, o.valor, lista))} />
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

/** No computador: um botão que abre a lista num balão. Ela fica aberta enquanto se marca. */
export function EscolhaDeVarios({ filtro }: { filtro: FiltroDeVarios }) {
  const { aberto, alternar, fechar, caixa, botao } = useBalao<HTMLSpanElement>();
  return (
    <span className="escolha adv-escolha varios-escolha" ref={caixa}>
      <button type="button" ref={botao} className={classes('escolha-bt', filtro.valor !== '' && 'ligado')} aria-expanded={aberto} aria-label={`${filtro.rotulo}: ${filtro.texto}`} onClick={alternar}>
        <span>
          <UmDito dito={filtro} />
        </span>
        <IconeChevron />
      </button>
      {aberto && (
        <div className="balao">
          <ListaDeVarios filtro={filtro} aoFechar={fechar} />
        </div>
      )}
    </span>
  );
}
