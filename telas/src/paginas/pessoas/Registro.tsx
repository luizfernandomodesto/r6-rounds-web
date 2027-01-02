/** O que aconteceu, do mais novo para o mais antigo, 100 por vez. */
import { useState } from 'react';
import type { EventoDoRegistro, RespostaRegistro } from '../../../../shared/contrato';
import { EVENTOS } from '../../../../shared/mensagens';
import { ehItem, type Quadrado, telaDo, TELAS, type Tela } from '../../../../shared/visao';
import { Botao } from '../../componentes/Botao';
import { Carregando, Erro } from '../../componentes/Estados';
import { comoErro, type ErroDaApi, pedir } from '../../nucleo/api';
import { diaEHora } from '../../nucleo/atualizado';
import { useLingua, useT } from '../../nucleo/lingua';
import { usePedido } from '../../nucleo/usePedido';
import { logos as L } from '../../textos/logos';
import { pessoas as T } from '../../textos/pessoas';
import { preencher } from '../../textos/tipos';
import { nomesDaVisao, quadradosQueSairam, telasQueSairam, visao as V } from '../../textos/visao';

/** Na primeira olhada, só os últimos: o resto a um toque. */
const NO_COMECO = 8;

export function Registro() {
  const t = useT();
  const { lingua } = useLingua();
  const { resposta, erro: erroDaPrimeira, recarregar } = usePedido<RespostaRegistro>('/api/admin/registro');
  /** As páginas mais antigas, pedidas pelo botão. */
  const [antigas, setAntigas] = useState<RespostaRegistro>({ eventos: [], proximo: null });
  const [mostrar, setMostrar] = useState(NO_COMECO);
  const [erroDasAntigas, setErro] = useState<ErroDaApi | null>(null);
  // um tipo que esta versão da tela não conhece (o site acabou de mudar) fica de fora, em vez de derrubar a página
  const eventos = resposta ? [...resposta.eventos, ...antigas.eventos].filter((e) => Object.hasOwn(EVENTOS, e.tipo)) : null;
  const proximo = antigas.eventos.length ? antigas.proximo : (resposta?.proximo ?? null);
  const erro = erroDaPrimeira ?? erroDasAntigas;

  const buscar = async (antes: number) => {
    try {
      const veio = await pedir<RespostaRegistro>(`/api/admin/registro?antes=${antes}`);
      setAntigas((ja) => ({ eventos: [...ja.eventos, ...veio.eventos], proximo: veio.proximo }));
      setErro(null);
    } catch (e) {
      setErro(comoErro(e));
    }
  };

  const texto = (e: EventoDoRegistro): string => {
    const base = preencher(EVENTOS[e.tipo][lingua], { quem: e.quem ?? t(T.planilha), alvo: e.alvo ?? '\u2013' });
    const item = String(e.detalhe?.item ?? '');
    const saiu = telasQueSairam[item.split('.')[0]!];
    if (saiu) return t(T.comItem, { texto: base, item: t(saiu) });
    const titulo = ehItem(item) ? nomesDaVisao[item] : quadradosQueSairam[item];
    if (titulo) {
      const nome = t(titulo);
      return t(T.comItem, { texto: base, item: TELAS.has(item as Tela) ? nome : t(V.dentroDaTela, { tela: t(nomesDaVisao[telaDo(item as Quadrado)]), quadrado: nome }) });
    }
    const { jogador, modo, de, para } = e.detalhe ?? {};
    if (modo !== undefined) return t(T.comItem, { texto: base, item: t(modo === 'escuro' ? L.escuro : L.claro) });
    const mais = jogador ?? de ?? para;
    return mais === undefined ? base : t(T.comJogador, { texto: base, jogador: mais });
  };

  if (!eventos) return erro ? <Erro erro={erro} aoTentar={recarregar} /> : <Carregando />;
  return (
    <section className="cartao pe-registro">
      <div className="cab">
        <h2>{t(T.registro)}</h2>
      </div>
      {erro && <Erro erro={erro} />}
      {eventos.length === 0 ? (
        <p className="nota">{t(T.semEventos)}</p>
      ) : (
        <ol>
          {eventos.slice(0, mostrar).map((e) => (
            <li key={e.id}>
              <span>{texto(e)}</span>
              <small>
                {t(T.quando, diaEHora(e.quando))}
                {e.pais && ` · ${e.pais}`}
              </small>
            </li>
          ))}
        </ol>
      )}
      {(eventos.length > mostrar || proximo !== null) && (
        <Botao
          className="pe-mais"
          onClick={() => {
            if (mostrar >= eventos.length && proximo !== null) void buscar(proximo);
            setMostrar((n) => n + 50);
          }}
        >
          {t(T.maisAntigos)}
        </Botao>
      )}
    </section>
  );
}
