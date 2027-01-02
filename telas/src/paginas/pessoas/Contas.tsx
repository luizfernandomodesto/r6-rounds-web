/** As contas: quem espera, quem está dentro e quem ficou de fora. */
import { useState } from 'react';
import type { Papel, RespostaLinkDeSenha, RespostaUsuarios, UsuarioNaLista } from '../../../../shared/contrato';
import { AvatarDaConta } from '../../componentes/Avatar';
import { Botao } from '../../componentes/Botao';
import { Escolha } from '../../componentes/Campo';
import { Carregando, Erro } from '../../componentes/Estados';
import { IconeChevron } from '../../componentes/Icones';
import { Janela } from '../../componentes/Janela';
import { comoErro, type ErroDaApi, pedir } from '../../nucleo/api';
import { diaEHora } from '../../nucleo/atualizado';
import { useDados } from '../../nucleo/dados';
import { useT } from '../../nucleo/lingua';
import { useEu, useSessao } from '../../nucleo/sessao';
import { usePedido } from '../../nucleo/usePedido';
import { papeis } from '../../textos/papeis';
import { pessoas as T } from '../../textos/pessoas';
import { Copiavel } from './Copiavel';

/** As ações que pedem confirmação. */
const CONFIRMAR = {
  bloquear: { titulo: T.bloquearTitulo, texto: T.bloquearTexto, botao: T.bloquear, perigo: true },
  remover: { titulo: T.removerTitulo, texto: T.removerTexto, botao: T.remover, perigo: true },
  admin: { titulo: T.promoverTitulo, texto: T.promoverTexto, botao: T.mudarPapel, perigo: false },
  desconectar: { titulo: T.desconectarTitulo, texto: T.desconectarTexto, botao: T.desconectar, perigo: true },
} as const;

const DEIXAR_DE_MANDAR = { titulo: T.rebaixarTitulo, texto: T.rebaixarTexto, botao: T.mudarPapel, perigo: true } as const;

/** Mudar a função: a ação tem o nome do que a pessoa passa a ser. */
type Acao = keyof typeof CONFIRMAR | Papel | 'aceitar' | 'recusar' | 'desbloquear';

const PAPEIS: readonly Papel[] = ['player', 'staff', 'admin'];

function perguntaDe(u: UsuarioNaLista, acao: Acao): (typeof CONFIRMAR)[keyof typeof CONFIRMAR] | typeof DEIXAR_DE_MANDAR | null {
  if (acao in CONFIRMAR) return CONFIRMAR[acao as keyof typeof CONFIRMAR];
  return u.papel === 'admin' && (acao === 'staff' || acao === 'player') ? DEIXAR_DE_MANDAR : null;
}

interface Fazer {
  agir: (u: UsuarioNaLista, acao: Acao) => void;
  ligar: (u: UsuarioNaLista, jogador: string) => void;
  link: (u: UsuarioNaLista) => void;
  ocupado: boolean;
}

export function Contas({ aoMudar }: { aoMudar: () => void }) {
  const t = useT();
  const { atualizar } = useSessao();
  const { resposta, erro, recarregar } = usePedido<RespostaUsuarios>('/api/admin/usuarios');
  const [falha, setFalha] = useState<ErroDaApi | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmar, setConfirmar] = useState<{ u: UsuarioNaLista; acao: Acao } | null>(null);
  const [linkNovo, setLinkNovo] = useState<{ nome: string; url: string } | null>(null);
  const [apagarTudo, setApagarTudo] = useState(false);

  const mandar = async (pedido: () => Promise<unknown>) => {
    setOcupado(true);
    setFalha(null);
    try {
      await pedido();
    } catch (e) {
      setFalha(comoErro(e)); // "estado errado": outra pessoa já resolveu; a lista é pedida de novo logo abaixo
    }
    setOcupado(false);
    recarregar();
    aoMudar();
    void atualizar(); // o número de quem espera, no menu
  };
  const rota = (u: UsuarioNaLista, resto: string) => `/api/admin/usuarios/${u.id}/${resto}`;
  const executar = (u: UsuarioNaLista, acao: Acao) => mandar(() => pedir(rota(u, acao), { corpo: {} }));

  const fazer: Fazer = {
    ocupado,
    agir: (u, acao) => {
      if (perguntaDe(u, acao)) setConfirmar({ u, acao });
      else void executar(u, acao);
    },
    ligar: (u, jogador) => void mandar(() => (jogador ? pedir(rota(u, 'jogador'), { corpo: { jogador } }) : pedir(rota(u, 'sem-jogador'), { corpo: {} }))),
    link: (u) =>
      void mandar(async () => {
        const { caminho } = await pedir<RespostaLinkDeSenha>(rota(u, 'link-de-senha'), { corpo: {} });
        setLinkNovo({ nome: u.nome, url: window.location.origin + caminho });
      }),
  };

  if (!resposta) return erro ? <Erro erro={erro} aoTentar={recarregar} /> : <Carregando />;
  const { usuarios } = resposta;
  const esperando = usuarios.filter((u) => u.estado === 'esperando');
  const dentro = usuarios.filter((u) => u.estado === 'aceito');
  const fora = usuarios.filter((u) => u.estado === 'bloqueado' || u.estado === 'recusado');
  const pedida = confirmar && perguntaDe(confirmar.u, confirmar.acao);

  return (
    <>
      {falha && <Erro erro={falha} />}
      {erro && <Erro erro={erro} aoTentar={recarregar} />}
      <section className="cartao pe-esperando">
        <div className="cab">
          <h2>{t(T.esperando)}</h2>
          {esperando.length > 0 && <span className="pe-conta">{esperando.length}</span>}
        </div>
        {esperando.length === 0 ? (
          <p className="nota">{t(T.semPedidos)}</p>
        ) : (
          <ul>
            {esperando.map((u) => (
              <li key={u.id} className="pe-pedido">
                <Quem u={u} indice={usuarios.indexOf(u)}>
                  {u.login} · {t(T.pediuEm, { dia: diaEHora(u.criadoEm).dia })}
                </Quem>
                <span className="pe-botoes">
                  <Funcao u={u} fazer={fazer} />
                  <Botao variante="primario" disabled={ocupado} onClick={() => fazer.agir(u, 'aceitar')}>
                    {t(T.aceitar)}
                  </Botao>
                  <Botao disabled={ocupado} onClick={() => fazer.agir(u, 'recusar')}>
                    {t(T.recusar)}
                  </Botao>
                </span>
              </li>
            ))}
          </ul>
        )}
        {/* a saída para uma fila cheia de pedidos falsos: um por um não zera o limite de cadastros do dia */}
        {esperando.length > 1 && (
          <p className="pe-apagar">
            <Botao className="pe-ruim" disabled={ocupado} onClick={() => setApagarTudo(true)}>
              {t(T.apagarPedidos)}
            </Botao>
          </p>
        )}
      </section>

      <section className="cartao pe-dentro">
        <div className="cab">
          <h2>{t(T.dentro)}</h2>
          <span className="pe-conta">{dentro.length}</span>
        </div>
        <ul>
          {dentro.map((u) => (
            <li key={u.id}>
              <Membro u={u} indice={usuarios.indexOf(u)} fazer={fazer} />
            </li>
          ))}
        </ul>
      </section>

      {fora.length > 0 && (
        <section className="cartao pe-fora">
          <div className="cab">
            <h2>{t(T.fora)}</h2>
            <span className="pe-conta">{fora.length}</span>
          </div>
          <ul>
            {fora.map((u) => (
              <li key={u.id} className="pe-pedido">
                <Quem u={u} indice={usuarios.indexOf(u)}>
                  {u.login} · {t(u.estado === 'bloqueado' ? T.bloqueado : T.recusado)}
                </Quem>
                <span className="pe-botoes">
                  <Botao disabled={ocupado} onClick={() => fazer.agir(u, u.estado === 'bloqueado' ? 'desbloquear' : 'aceitar')}>
                    {t(u.estado === 'bloqueado' ? T.desbloquear : T.aceitar)}
                  </Botao>
                  <Botao disabled={ocupado} onClick={() => fazer.agir(u, 'remover')}>
                    {t(T.remover)}
                  </Botao>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Janela
        aberta={confirmar !== null}
        titulo={pedida && confirmar ? t(pedida.titulo, { nome: confirmar.u.nome }) : ''}
        confirmar={pedida ? t(pedida.botao) : ''}
        perigo={pedida?.perigo ?? false}
        aoConfirmar={() => {
          if (!confirmar) return;
          setConfirmar(null);
          void executar(confirmar.u, confirmar.acao);
        }}
        aoFechar={() => setConfirmar(null)}
      >
        {pedida && <p>{t(pedida.texto)}</p>}
        {confirmar && confirmar.u.fezAChave && confirmar.acao !== 'admin' && confirmar.acao !== 'desconectar' && <p>{t(T.chaveVaiParar)}</p>}
        {confirmar && confirmar.u.fezAChaveDasPartidas && confirmar.acao !== 'admin' && confirmar.acao !== 'desconectar' && <p>{t(T.chaveDasPartidasVaiParar)}</p>}
        {confirmar && confirmar.u.fezAChaveDosStats && confirmar.acao !== 'admin' && confirmar.acao !== 'desconectar' && <p>{t(T.chaveDosStatsVaiParar)}</p>}
      </Janela>
      <Janela
        aberta={apagarTudo}
        titulo={t(T.apagarTitulo, { n: esperando.length })}
        confirmar={t(T.apagarPedidos)}
        perigo
        aoConfirmar={() => {
          setApagarTudo(false);
          void mandar(() => pedir('/api/admin/pedidos/apagar', { corpo: {} }));
        }}
        aoFechar={() => setApagarTudo(false)}
      >
        <p>{t(T.apagarTexto)}</p>
      </Janela>
      <Copiavel titulo={linkNovo ? t(T.linkTitulo, { nome: linkNovo.nome }) : ''} texto={t(T.linkTexto)} valor={linkNovo?.url ?? null} aoFechar={() => setLinkNovo(null)} />
    </>
  );
}

function Quem({ u, indice, children }: { u: UsuarioNaLista; indice: number; children: React.ReactNode }) {
  return (
    <span className="pe-quem">
      <AvatarDaConta nome={u.nome} jogador={u.jogador} indice={indice} />
      <span>
        <strong>{u.nome}</strong>
        <small>{children}</small>
      </span>
    </span>
  );
}

/** O tipo de conta. Administrador só se torna quem já tem acesso. */
function Funcao({ u, fazer }: { u: UsuarioNaLista; fazer: Fazer }) {
  const t = useT();
  const opcoes = PAPEIS.filter((p) => p !== 'admin' || u.estado === 'aceito').map((p) => ({ valor: p, nome: t(papeis[p]) }));
  return <Escolha rotulo={`${t(T.papel)}: ${u.nome}`} valor={u.papel} opcoes={opcoes} aoMudar={(p) => fazer.agir(u, p as Papel)} desligada={fazer.ocupado} />;
}

/** Uma conta com acesso: fechada mostra quem é; aberta, a função, o jogador ligado e o que dá para fazer. */
function Membro({ u, indice, fazer }: { u: UsuarioNaLista; indice: number; fazer: Fazer }) {
  const t = useT();
  const eu = useEu().pessoa;
  const { estado } = useDados();
  const euMesmo = u.id === eu.id;
  const nomes = estado.fase === 'pronto' ? estado.dados.jogadores.map((j) => j.nome) : [];
  if (u.jogador && !nomes.includes(u.jogador)) nomes.push(u.jogador);
  const acesso = u.ultimoAcesso ? t(T.ultimoAcesso, diaEHora(u.ultimoAcesso)) : t(T.nuncaEntrou);

  return (
    <details className="pe-membro">
      <summary>
        <Quem u={u} indice={indice}>
          {u.login}
          {u.jogador && <> · {u.jogador}</>}
        </Quem>
        <span className={`pe-papel ${u.papel}`}>{t(papeis[u.papel])}</span>
        <IconeChevron />
      </summary>
      <div className="pe-aberto">
        <div className="pe-campos">
          {!u.dono && !euMesmo && (
            <div className="campo">
              <span className="rot">{t(T.papel)}</span>
              <Funcao u={u} fazer={fazer} />
            </div>
          )}
          {u.papel !== 'staff' && (
            <div className="campo">
              <span className="rot">{t(T.jogador)}</span>
              <Escolha
                rotulo={`${t(T.jogador)}: ${u.nome}`}
                valor={u.jogador ?? ''}
                opcoes={[{ valor: '', nome: t(T.semJogador) }, ...nomes.map((n) => ({ valor: n, nome: n }))]}
                aoMudar={(v) => fazer.ligar(u, v)}
                desligada={fazer.ocupado}
              />
            </div>
          )}
        </div>
        <p className="nota">
          {euMesmo ? `${t(T.estaConta)} · ` : ''}
          {acesso} · {t(T.aparelhos, { n: u.sessoesAbertas })}
        </p>
        <div className="pe-botoes">
          {/* o primeiro administrador não pode ser bloqueado, removido nem mudar de função; e ninguém faz isso com a própria conta por aqui */}
          {!u.dono && !euMesmo && (
            <Botao disabled={fazer.ocupado} onClick={() => fazer.agir(u, 'desconectar')}>
              {t(T.desconectar)}
            </Botao>
          )}
          {(!u.dono || euMesmo) && (
            <Botao disabled={fazer.ocupado} onClick={() => fazer.link(u)}>
              {t(T.linkDeSenha)}
            </Botao>
          )}
          {!u.dono && !euMesmo && (
            <>
              <Botao className="pe-ruim" disabled={fazer.ocupado} onClick={() => fazer.agir(u, 'bloquear')}>
                {t(T.bloquear)}
              </Botao>
              <Botao className="pe-ruim" disabled={fazer.ocupado} onClick={() => fazer.agir(u, 'remover')}>
                {t(T.remover)}
              </Botao>
            </>
          )}
        </div>
      </div>
    </details>
  );
}
