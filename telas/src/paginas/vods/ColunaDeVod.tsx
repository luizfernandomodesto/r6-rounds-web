/** O filtro e a ordem de uma coluna da busca de VODs, como o funil da planilha: num balão no computador, na folha no celular. */
import { useId, useMemo, useState } from 'react';
import { Caixinha } from '../../componentes/Caixinha';
import { classes } from '../../componentes/classes';
import { IconeBusca, IconeChevron, IconeFunil } from '../../componentes/Icones';
import { Miniatura } from '../../componentes/Miniatura';
import type { Sentido } from '../../componentes/ordem';
import { LogoDoOperador } from '../../componentes/Operador';
import { useBalao } from '../../componentes/useBalao';
import { ENTRE_PLACARES } from '../../nucleo/formatos';
import { useLingua, useT } from '../../nucleo/lingua';
import type { MapaJogado } from '../../../../shared/painel/src/index.ts';
import { mostrarData } from '../../nucleo/datas';
import { filtros as F } from '../../textos/filtros';
import { inicio as I } from '../../textos/inicio';
import type { Texto } from '../../textos/tipos';
import { vods as V } from '../../textos/vods';
import { EscolhaDoPeriodo } from './EscolhaDoPeriodo';
import { type ColunaDeVod, type EscolhaDeVods, ehDeBans, grupoInteiro, marcar, type NomesDasChaves, type OpcaoDaColuna, opcoesDaColuna, periodoDaChave, TODOS_OS_MAPAS, VAZIA } from './vods';

/** Tudo que o balão e a folha precisam para filtrar e ordenar. */
export interface ControleDeVods {
  /** Todos os scrims. */
  lista: readonly MapaJogado[];
  /** Há scrim em mapa de fora do pool competitivo? */
  temDeFora: boolean;
  nomes: NomesDasChaves;
  escolha: EscolhaDeVods;
  mudar: (parte: Partial<EscolhaDeVods>) => void;
}

/** Os títulos na tabela (curtos) e na folha e nas etiquetas (os bans dizem de que metade são). */
const TITULO: Record<ColunaDeVod, Texto> = {
  data: V.data,
  adv: V.adversario,
  mapa: V.mapa,
  tier: V.tier,
  atk: V.ataque,
  atkNossos: V.bansDoTimeCurto,
  atkDeles: V.bansDoAdversarioCurto,
  def: V.defesa,
  defNossos: V.bansDoTimeCurto,
  defDeles: V.bansDoAdversarioCurto,
  res: V.resultado,
};

export function useTituloDaColuna(): (coluna: ColunaDeVod, completo?: boolean) => string {
  const t = useT();
  return (coluna, completo = false) => {
    const titulo = t(TITULO[coluna]);
    return completo && ehDeBans(coluna) ? t(coluna.startsWith('atk') ? V.noAtaqueColuna : V.naDefesaColuna, { coluna: titulo }) : titulo;
  };
}

/** O que vale numa coluna sem nada marcado: "All Time", "Competitive Pool" ou "All". */
export function useSemMarca({ temDeFora }: ControleDeVods): (coluna: ColunaDeVod) => string {
  const t = useT();
  return (coluna) => t(coluna === 'data' ? F.todoOPeriodo : coluna === 'mapa' && temDeFora ? F.poolCompetitivo : V.todas);
}

/** No ataque o time bane defensores e o adversário bane atacantes; na defesa é o contrário. */
export const ladoDosBans = (coluna: ColunaDeVod): 'atk' | 'def' => (coluna === 'atkNossos' || coluna === 'defDeles' ? 'def' : 'atk');

/** O primeiro sentido é o que a pessoa costuma querer: o mais novo, de A a Z, o melhor placar. */
export function sentidosDe(coluna: ColunaDeVod): readonly { sentido: Sentido; nome: Texto }[] {
  if (coluna === 'data') return [{ sentido: 'descending', nome: V.novos }, { sentido: 'ascending', nome: V.antigos }];
  if (coluna === 'tier') return [{ sentido: 'ascending', nome: V.tier1Primeiro }, { sentido: 'descending', nome: V.tier3Primeiro }];
  if (coluna === 'atk' || coluna === 'def' || coluna === 'res') return [{ sentido: 'descending', nome: V.melhores }, { sentido: 'ascending', nome: V.piores }];
  return [{ sentido: 'ascending', nome: V.aZ }, { sentido: 'descending', nome: V.zA }];
}

const VAZIO: Partial<Record<ColunaDeVod, Texto>> = { data: V.semData, adv: I.semAdversario, mapa: V.semMapa, tier: V.semTier, atk: V.semPlacar, def: V.semPlacar, res: V.semPlacar };
const DO_RESULTADO: Readonly<Record<string, Texto>> = { W: I.vitoria, L: I.derrota, T: I.empate };

/** A chave em palavras: "2031-01-05" -> "01/05/31", "2031-01" -> "January 2031", "30d" -> "Last 30 Days", "W 8-4" -> "8–4". */
export function useNomeDaChave(nomes: NomesDasChaves): (coluna: ColunaDeVod, chave: string, sozinha?: boolean) => string {
  const t = useT();
  const { lingua } = useLingua();
  const meses = useMemo(() => new Intl.DateTimeFormat(lingua === 'pt' ? 'pt-BR' : 'en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }), [lingua]);
  return (coluna, chave, sozinha = false) => {
    if (chave === VAZIA) return t(VAZIO[coluna] ?? V.semBan);
    const doPlacar = (p: string): string => (p === VAZIA ? t(V.semPlacar) : p.replace('-', ENTRE_PLACARES));
    switch (coluna) {
      case 'data': {
        const p = periodoDaChave(chave);
        if (p?.periodo) return t(p.periodo === '7' ? F.ultimos7 : F.ultimos30);
        if (p) {
          const [inicio, fim] = [mostrarData(p.inicio), mostrarData(p.fim)];
          return inicio && fim ? t(I.periodo, { inicio, fim }) : inicio ? t(V.desde, { dia: inicio }) : t(V.ate, { dia: fim });
        }
        const [ano = '', mes = '', dia] = chave.split('-');
        if (dia) return `${mes}/${dia}/${ano.slice(2)}`;
        const quando = new Date(`${chave}-01T00:00:00Z`);
        return Number.isNaN(quando.getTime()) ? chave : meses.format(quando);
      }
      case 'tier':
        return sozinha ? chave : `${t(V.tier)} ${chave}`;
      case 'atk':
      case 'def':
        return doPlacar(chave);
      case 'res': {
        const [letra = '', p] = chave.split(' ');
        const nome = DO_RESULTADO[letra] ? t(DO_RESULTADO[letra]) : letra;
        return p === undefined ? nome : sozinha ? `${nome} ${doPlacar(p)}` : doPlacar(p);
      }
      case 'adv':
      case 'mapa':
        if (chave === TODOS_OS_MAPAS) return t(F.todosOsMapas);
        return nomes[coluna].get(chave) ?? chave;
      default:
        return chave === '?' ? t(V.banDesconhecido) : chave;
    }
  };
}

const simples = (texto: string): string => texto.trim().toLowerCase();
/** Com mais opções que isto, aparece a busca. */
const SEM_BUSCA_ATE = 8;

/**
 * O conteúdo do filtro: a ordem (na folha ela fica no alto, uma só), a busca e as caixinhas. Nenhuma marcada = todas. Em Date, o
 * período vem antes das caixinhas; em Map, nenhuma marcada é o pool competitivo, e "All Maps" soma os de fora.
 */
export function EscolhaDaColuna({ coluna, controle, aoFechar }: { coluna: ColunaDeVod; controle: ControleDeVods; aoFechar?: () => void }) {
  const t = useT();
  const { lista, temDeFora, nomes, escolha, mudar } = controle;
  const nomeDaChave = useNomeDaChave(nomes);
  const tituloDe = useTituloDaColuna();
  const semMarca = useSemMarca(controle);
  const [busca, setBusca] = useState('');
  const [abertos, setAbertos] = useState<readonly string[]>([]);
  const opcoes = useMemo(() => opcoesDaColuna(lista, escolha, coluna, nomes), [lista, escolha, coluna, nomes]);
  const marcadas = escolha.filtros[coluna] ?? [];
  const id = useId();

  const guardar = (novas: readonly string[]) => {
    const filtros = { ...escolha.filtros };
    if (novas.length) filtros[coluna] = novas;
    else delete filtros[coluna];
    mudar({ filtros });
  };
  const procurado = simples(busca);
  // (a chave do adversário é o nome dele na planilha: acha pelos dois)
  const casa = (o: OpcaoDaColuna): boolean => simples(nomeDaChave(coluna, o.chave)).includes(procurado) || (coluna === 'adv' && o.chave.includes(procurado));
  const quantas = opcoes.reduce((s, o) => s + 1 + o.filhos.length, 0);
  const achadas = procurado
    ? opcoes.flatMap((o) => {
        const filhos = o.filhos.filter(casa);
        return casa(o) || filhos.length ? [{ o, filhos: casa(o) ? o.filhos : filhos, aberto: filhos.length > 0 }] : [];
      })
    : opcoes.map((o) => ({ o, filhos: o.filhos, aberto: false }));

  const imagem = (chave: string) => {
    if (ehDeBans(coluna)) return <LogoDoOperador operador={chave} lado={ladoDosBans(coluna)} />;
    return coluna === 'mapa' && chave !== VAZIA ? <Miniatura mapa={chave} tamanho="mini" /> : undefined;
  };

  return (
    <div className="col-escolha">
      {aoFechar && (
        <div className="col-ordem" role="group" aria-label={t(V.ordem)}>
          {sentidosDe(coluna).map(({ sentido, nome }) => (
            <button
              key={sentido}
              type="button"
              aria-pressed={escolha.ordem.coluna === coluna && escolha.ordem.sentido === sentido}
              onClick={() => {
                mudar({ ordem: { coluna, sentido } });
                aoFechar();
              }}
            >
              {t(nome)}
            </button>
          ))}
        </div>
      )}
      {coluna === 'data' && <EscolhaDoPeriodo marcadas={marcadas} aoMudar={guardar} {...(aoFechar && { aoFechar })} />}
      {quantas > SEM_BUSCA_ATE && (
        <span className="entrada adv-busca">
          <IconeBusca />
          <input type="search" placeholder={t(V.procurar)} aria-label={t(V.procurar)} value={busca} maxLength={60} autoComplete="off" onChange={(e) => setBusca(e.target.value)} />
        </span>
      )}
      <div className="col-lista" role="group" aria-label={tituloDe(coluna, true)}>
        {!procurado && coluna !== 'data' && <Caixinha marcada={marcadas.length === 0} texto={semMarca(coluna)} aoMudar={() => guardar([])} />}
        {!procurado && coluna === 'mapa' && temDeFora && <Caixinha marcada={marcadas.includes(TODOS_OS_MAPAS)} texto={t(F.todosOsMapas)} aoMudar={() => guardar([TODOS_OS_MAPAS])} />}
        {achadas.length === 0 && <p className="nota">{t(V.nadaAqui)}</p>}
        <ul>
          {achadas.map(({ o, filhos, aberto }) => {
            const inteiro = marcadas.includes(o.chave);
            const temFilhoMarcado = o.filhos.some((f) => marcadas.includes(f.chave));
            const mostra = filhos.length > 0 && (aberto || abertos.includes(o.chave));
            const nome = nomeDaChave(coluna, o.chave);
            const marcarNoGrupo = (chave: string) => guardar(marcar(marcadas, chave, o.filhos.length ? grupoInteiro(lista, coluna, o.chave) : undefined));
            return (
              <li key={o.chave}>
                <div className="col-linha">
                  <Caixinha marcada={inteiro} parcial={temFilhoMarcado} texto={nome} n={o.n} imagem={imagem(o.chave)} aoMudar={() => marcarNoGrupo(o.chave)} />
                  {/* com a busca, o grupo que tem um dia achado já vem aberto */}
                  {o.filhos.length > 0 && !aberto && (
                    <button
                      type="button"
                      className="col-abre"
                      aria-expanded={mostra}
                      aria-controls={`${id}-${o.chave}`}
                      aria-label={t(V.abrirGrupo, { nome })}
                      onClick={() => setAbertos((a) => (a.includes(o.chave) ? a.filter((c) => c !== o.chave) : [...a, o.chave]))}
                    >
                      <IconeChevron />
                    </button>
                  )}
                </div>
                {mostra && (
                  <ul className="col-filhos" id={`${id}-${o.chave}`}>
                    {filhos.map((f) => (
                      <li key={f.chave}>
                        <Caixinha marcada={inteiro || marcadas.includes(f.chave)} texto={nomeDaChave(coluna, f.chave)} n={f.n} aoMudar={() => marcarNoGrupo(f.chave)} />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/** O título de uma coluna no computador: tocar abre o filtro dela. */
export function TituloDaColuna({ coluna, controle, classe, aDireita }: { coluna: ColunaDeVod; controle: ControleDeVods; classe?: string; aDireita?: boolean }) {
  const t = useT();
  const { aberto, alternar, fechar, caixa, botao } = useBalao<HTMLDivElement>();
  const tituloDe = useTituloDaColuna();
  const { ordem, filtros } = controle.escolha;
  const filtrada = Boolean(filtros[coluna]?.length);
  const sentido = ordem.coluna === coluna ? ordem.sentido : null;
  const ditos = [tituloDe(coluna, true)];
  if (sentido) ditos.push(t(sentidosDe(coluna).find((s) => s.sentido === sentido)!.nome));
  if (filtrada) ditos.push(t(V.filtrada));
  return (
    <div className={classes('col-titulo', `ct-${coluna}`, classe, aDireita && 'a-direita')} ref={caixa}>
      <button type="button" ref={botao} className={classes(filtrada && 'filtrada', sentido)} aria-expanded={aberto} aria-label={ditos.join(', ')} onClick={alternar}>
        <span>{tituloDe(coluna)}</span>
        {filtrada && <IconeFunil />}
        {(sentido || !filtrada) && <IconeChevron />}
      </button>
      {aberto && (
        <div className="balao" role="group" aria-label={tituloDe(coluna, true)}>
          <EscolhaDaColuna coluna={coluna} controle={controle} aoFechar={fechar} />
        </div>
      )}
    </div>
  );
}
