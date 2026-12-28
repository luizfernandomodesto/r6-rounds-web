/** "Filter and sort": as mesmas escolhas das colunas, numa folha, para as telas em que os títulos não cabem. */
import { type ReactNode, useId, useRef, useState } from 'react';
import { Botao } from '../../componentes/Botao';
import { Escolha } from '../../componentes/Campo';
import { classes } from '../../componentes/classes';
import { Ditos } from '../../componentes/Ditos';
import { IconeChevron, IconeFechar, IconeFiltro } from '../../componentes/Icones';
import { LogoDoOperador } from '../../componentes/Operador';
import { largarCampo } from '../../componentes/useBalao';
import { useT } from '../../nucleo/lingua';
import { filtros as F } from '../../textos/filtros';
import { vods as V } from '../../textos/vods';
import { type ControleDeVods, EscolhaDaColuna, ladoDosBans, sentidosDe, useNomeDaChave, useSemMarca, useTituloDaColuna } from './ColunaDeVod';
import { COLUNAS, type ColunaDeVod, ehDeBans, SEM_ESCOLHA } from './vods';

/** Até quantos nomes uma etiqueta diz antes do "+2". */
const NA_ETIQUETA = 2;

/** "Bank, Border +1": o que está marcado numa coluna; nos bans, com a logo de cada operador. */
export function useResumoDaColuna({ escolha, nomes }: ControleDeVods): (coluna: ColunaDeVod) => { texto: string; mostrar: ReactNode } {
  const t = useT();
  const nomeDaChave = useNomeDaChave(nomes);
  return (coluna) => {
    const marcadas = escolha.filtros[coluna] ?? [];
    const ditos = marcadas.slice(0, NA_ETIQUETA).map((c) => ({ texto: nomeDaChave(coluna, c, true), ...(ehDeBans(coluna) && { imagem: <LogoDoOperador operador={c} lado={ladoDosBans(coluna)} /> }) }));
    const resto = marcadas.length > NA_ETIQUETA ? ` ${t(V.maisN, { n: marcadas.length - NA_ETIQUETA })}` : '';
    return {
      texto: ditos.map((d) => d.texto).join(', ') + resto,
      mostrar: (
        <>
          <Ditos lista={ditos} />
          {resto}
        </>
      ),
    };
  };
}

export function FolhaDeVods({ controle, quantos }: { controle: ControleDeVods; quantos: number }) {
  const t = useT();
  const { escolha, mudar } = controle;
  const folha = useRef<HTMLDialogElement>(null);
  const [aberta, setAberta] = useState<ColunaDeVod | null>(null);
  const id = useId();
  const tituloDe = useTituloDaColuna();
  const resumoDe = useResumoDaColuna(controle);
  const semMarca = useSemMarca(controle);
  const ligados = COLUNAS.filter((c) => escolha.filtros[c]?.length).length;
  const fechar = () => folha.current?.close();
  const abrir = (c: ColunaDeVod) => {
    // no celular, tocar num botão não tira o foco do campo
    largarCampo();
    setAberta((a) => (a === c ? null : c));
  };
  const ordens = COLUNAS.flatMap((coluna) => sentidosDe(coluna).map(({ sentido, nome }) => ({ valor: `${coluna}.${sentido}`, coluna, sentido, nome: t(V.ordemDaColuna, { coluna: tituloDe(coluna, true), ordem: t(nome) }) })));
  return (
    <>
      <button type="button" className="vod-filtrar" aria-haspopup="dialog" onClick={() => folha.current?.showModal()}>
        <IconeFiltro />
        <span>{t(V.filtrarEOrdenar)}</span>
        {ligados > 0 && <b>{ligados}</b>}
      </button>
      <dialog
        ref={folha}
        className="folha"
        aria-labelledby={`${id}-t`}
        onClose={() => setAberta(null)}
        onClick={(e) => {
          if (e.target === folha.current) fechar();
        }}
      >
        <div className="folha-dentro">
          <div className="folha-topo">
            <strong id={`${id}-t`}>{t(V.filtrarEOrdenar)}</strong>
            <button type="button" aria-label={t(F.fechar)} onClick={fechar}>
              <IconeFechar />
            </button>
          </div>
          <div className="campo">
            <span className="rot">{t(V.ordem)}</span>
            <Escolha
              rotulo={t(V.ordem)}
              valor={`${escolha.ordem.coluna}.${escolha.ordem.sentido}`}
              opcoes={ordens}
              aoMudar={(v) => {
                const o = ordens.find((x) => x.valor === v);
                if (o) mudar({ ordem: { coluna: o.coluna, sentido: o.sentido } });
              }}
            />
          </div>
          <ul className="folha-colunas">
            {COLUNAS.map((c) => (
              <li key={c}>
                <button type="button" className={classes('folha-coluna', Boolean(escolha.filtros[c]?.length) && 'ligada')} aria-expanded={aberta === c} onClick={() => abrir(c)}>
                  <span>{tituloDe(c, true)}</span>
                  <b>{resumoDe(c).texto ? resumoDe(c).mostrar : semMarca(c)}</b>
                  <IconeChevron />
                </button>
                {aberta === c && <EscolhaDaColuna coluna={c} controle={controle} />}
              </li>
            ))}
          </ul>
          <div className="folha-pe">
            <Botao variante="primario" grande onClick={fechar}>
              {quantos === 1 ? t(V.verUmScrim) : t(V.verScrims, { n: quantos })}
            </Botao>
            {ligados > 0 && (
              <Botao className="limpar" onClick={() => mudar({ filtros: SEM_ESCOLHA.filtros, ordem: SEM_ESCOLHA.ordem })}>
                {t(V.limparTudo)}
              </Botao>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
