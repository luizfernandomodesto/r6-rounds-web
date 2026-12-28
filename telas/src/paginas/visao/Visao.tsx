/** O que Player e Staff veem: cada tela e cada quadrado com um interruptor por função. Vale na hora. Só administrador chega aqui. */
import { useRef, useState } from 'react';
import { type PapelDoPedido, PAPEIS_DO_PEDIDO, type RespostaVisao } from '../../../../shared/contrato';
import { comMudanca, DENTRO_DE, estaAVista, type Item, type Quadrado, TELAS, type Tela, temDadosDeJogador } from '../../../../shared/visao';
import { Cabeca } from '../../componentes/Cabeca';
import { classes } from '../../componentes/classes';
import { Carregando, Erro } from '../../componentes/Estados';
import { IconePessoa } from '../../componentes/Icones';
import { comoErro, type ErroDaApi, pedir } from '../../nucleo/api';
import { useT } from '../../nucleo/lingua';
import { usePedido } from '../../nucleo/usePedido';
import { papeis } from '../../textos/papeis';
import { nomesDaVisao, visao as T } from '../../textos/visao';

interface Mudanca {
  papel: PapelDoPedido;
  item: Item;
  esconder: boolean;
}
type Escondidos = Record<PapelDoPedido, ReadonlySet<Item>>;

const lerResposta = (r: RespostaVisao): Escondidos => ({ player: new Set(r.escondidos.player), staff: new Set(r.escondidos.staff) });
const aplicar = (e: Escondidos, { papel, item, esconder }: Mudanca): Escondidos => ({ ...e, [papel]: comMudanca(e[papel], item, esconder) });

/** O que o servidor tem, com os toques que ainda estão indo por cima. Os pedidos vão um de cada vez, na ordem dos toques. */
function useVisaoDosPapeis() {
  const { resposta, erro, recarregar } = usePedido<RespostaVisao>('/api/admin/visao');
  const [ultima, setUltima] = useState<RespostaVisao | null>(null);
  const [indo, setIndo] = useState<readonly Mudanca[]>([]);
  const [falha, setFalha] = useState<ErroDaApi | null>(null);
  const fila = useRef(Promise.resolve());
  const mudar = (m: Mudanca) => {
    setFalha(null);
    setIndo((antes) => [...antes, m]);
    fila.current = fila.current.then(async () => {
      try {
        setUltima(await pedir<RespostaVisao>(`/api/admin/visao/${m.esconder ? 'esconder' : 'mostrar'}`, { corpo: { papel: m.papel, item: m.item } }));
      } catch (e) {
        setFalha(comoErro(e)); // o interruptor volta para como estava
      }
      setIndo((antes) => antes.filter((x) => x !== m));
    });
  };
  const doServidor = ultima ?? resposta;
  return { escondidos: doServidor && indo.reduce(aplicar, lerResposta(doServidor)), erro, recarregar, falha, mudar };
}

export function Visao() {
  const t = useT();
  const { escondidos, erro, recarregar, falha, mudar } = useVisaoDosPapeis();
  return (
    <>
      <Cabeca titulo={t(T.titulo)} sub={t(T.sub)} />
      {falha && (
        <div className="vi-falha">
          <Erro erro={falha} />
        </div>
      )}
      {!escondidos ? (
        erro ? (
          <Erro erro={erro} aoTentar={recarregar} />
        ) : (
          <Carregando />
        )
      ) : (
        <>
          <p className="vi-legenda">
            <IconePessoa />
            {t(T.porJogador)}
          </p>
          <div className="vi-grade">
            {[...TELAS].map(([tela, quadrados]) => (
              <Cartao key={tela} tela={tela} quadrados={quadrados} escondidos={escondidos} aoMudar={mudar} />
            ))}
          </div>
        </>
      )}
    </>
  );
}

function Cartao({ tela, quadrados, escondidos, aoMudar }: { tela: Tela; quadrados: readonly Quadrado[]; escondidos: Escondidos; aoMudar: (m: Mudanca) => void }) {
  const t = useT();
  const nome = t(nomesDaVisao[tela]);
  return (
    <div className="vi-caixa">
      <section className="cartao vi-tela" aria-label={nome}>
        <div className="vi-cab">
          <h2>{nome}</h2>
          {PAPEIS_DO_PEDIDO.map((papel) => (
            <span key={papel} aria-hidden="true">
              {t(papeis[papel])}
            </span>
          ))}
        </div>
        <ul>
          <Linha item={tela} nome={t(T.telaInteira)} rotulo={nome} escondidos={escondidos} aoMudar={aoMudar} />
          {/* tela de um quadrado só: a linha da tela inteira já diz tudo */}
          {(quadrados.length > 1 ? quadrados : []).map((q) => (
            <Linha key={q} item={q} nome={t(nomesDaVisao[q])} rotulo={t(T.dentroDaTela, { tela: nome, quadrado: t(nomesDaVisao[q]) })} escondidos={escondidos} aoMudar={aoMudar} />
          ))}
        </ul>
      </section>
    </div>
  );
}

const ehTela = (item: Item): item is Tela => TELAS.has(item as Tela);

function Linha({ item, nome, rotulo, escondidos, aoMudar }: { item: Item; nome: string; rotulo: string; escondidos: Escondidos; aoMudar: (m: Mudanca) => void }) {
  const t = useT();
  const tela = ehTela(item);
  // dentro de um quadrado só, vai recuado embaixo dele
  const recuado = !tela && DENTRO_DE[item]?.length === 1;
  return (
    <li className={classes(tela ? 'vi-inteira' : recuado && 'vi-dentro')}>
      <span className="vi-nome">
        {nome}
        {!tela && temDadosDeJogador(item) && (
          <span className="vi-jog" title={t(T.porJogador)}>
            <IconePessoa />
            <span className="so-leitor">{t(T.porJogador)}</span>
          </span>
        )}
      </span>
      {PAPEIS_DO_PEDIDO.map((papel) => {
        const aVista = estaAVista(escondidos[papel], item);
        // com a tela (ou os quadrados de fora) escondida, este some junto; a escolha dele fica guardada para quando ela voltar
        const presa = !tela && !estaAVista(new Set([...escondidos[papel]].filter((x) => x !== item)), item);
        return (
          <button
            key={papel}
            type="button"
            role="switch"
            className="vi-chave"
            aria-checked={aVista}
            aria-label={t(T.paraQuem, { item: rotulo, papel: t(papeis[papel]) })}
            disabled={presa}
            onClick={() => aoMudar({ papel, item, esconder: aVista })}
          >
            <i />
          </button>
        );
      })}
    </li>
  );
}
