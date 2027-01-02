/** Um filtro em que se escolhe uma coisa só, com a imagem de cada uma (a logo do time, a foto do mapa) e, se a lista é grande, com busca. */
import { type ReactNode, useState } from 'react';
import { classes } from '../../componentes/classes';
import { UmDito } from '../../componentes/Ditos';
import { IconeBusca, IconeChevron } from '../../componentes/Icones';
import { useBalao } from '../../componentes/useBalao';

export interface OpcaoDeUm {
  valor: string;
  nome: string;
  imagem?: ReactNode;
}
export interface FiltroDeUm {
  id: string;
  rotulo: string;
  valor: string;
  /** O que está escolhido, em palavras. */
  texto: string;
  imagem?: ReactNode;
  /** O nome do padrão ("All Maps"); sem ele, não há como ficar sem escolha. */
  todos?: string;
  opcoes: readonly OpcaoDeUm[];
  /** Com isto, a lista tem busca. */
  busca?: { dica: string; nenhum: string };
  aoMudar: (v: string) => void;
}

export function ListaDeUm({ filtro, aoFechar }: { filtro: FiltroDeUm; aoFechar: () => void }) {
  const [procurado, setProcurado] = useState('');
  const limpo = procurado.trim().toLowerCase();
  const achados = limpo ? filtro.opcoes.filter((o) => o.nome.toLowerCase().includes(limpo)) : filtro.opcoes;
  const escolher = (valor: string) => {
    filtro.aoMudar(valor);
    aoFechar();
  };
  const item = (valor: string, nome: string, imagem?: ReactNode) => (
    <button key={valor} type="button" className={classes('adv-item', valor === filtro.valor && 'ligado')} aria-pressed={valor === filtro.valor} onClick={() => escolher(valor)}>
      {imagem}
      <span>{nome}</span>
    </button>
  );
  return (
    <div className="adv st-um">
      {filtro.busca && (
        <span className="entrada adv-busca">
          <IconeBusca />
          <input type="search" placeholder={filtro.busca.dica} aria-label={filtro.busca.dica} value={procurado} onChange={(e) => setProcurado(e.target.value)} />
        </span>
      )}
      <div className="adv-listas">
        {filtro.todos && !limpo && item('', filtro.todos)}
        {achados.map((o) => item(o.valor, o.nome, o.imagem))}
        {achados.length === 0 && <p className="nota">{filtro.busca?.nenhum}</p>}
      </div>
    </div>
  );
}

/** No computador: um botão que abre a lista num balão. */
export function EscolhaDeUm({ filtro }: { filtro: FiltroDeUm }) {
  const { aberto, alternar, fechar, caixa, botao } = useBalao<HTMLSpanElement>();
  return (
    <span className="escolha adv-escolha" ref={caixa}>
      <button type="button" ref={botao} className={classes('escolha-bt', filtro.valor !== '' && 'ligado')} aria-expanded={aberto} aria-label={`${filtro.rotulo}: ${filtro.texto}`} onClick={alternar}>
        <span>
          <UmDito dito={filtro} />
        </span>
        <IconeChevron />
      </button>
      {aberto && (
        <div className="balao">
          <ListaDeUm filtro={filtro} aoFechar={fechar} />
        </div>
      )}
    </span>
  );
}
