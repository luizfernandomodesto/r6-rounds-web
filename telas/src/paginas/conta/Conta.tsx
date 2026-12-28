/** A própria conta: quem é, trocar a senha, sair (deste aparelho ou de todos), a língua e o tema. */
import { type FormEvent, type ReactNode, useState } from 'react';
import { ERROS } from '../../../../shared/mensagens';
import { problemaDaSenha } from '../../../../shared/senha';
import { AvatarDaConta } from '../../componentes/Avatar';
import { Botao } from '../../componentes/Botao';
import { Cabeca } from '../../componentes/Cabeca';
import { Erro } from '../../componentes/Estados';
import { IconeSair } from '../../componentes/Icones';
import { Idioma } from '../../componentes/Idioma';
import { Janela } from '../../componentes/Janela';
import { Tema } from '../../componentes/Tema';
import { comoErro, type ErroDaApi, pedir } from '../../nucleo/api';
import { useLingua, useT } from '../../nucleo/lingua';
import { useEu, useSessao } from '../../nucleo/sessao';
import { conta as T } from '../../textos/conta';
import { papeis } from '../../textos/papeis';
import { entrada as E } from '../../textos/entrada';
import { CampoDeSenha } from '../entrada/CampoDeSenha';

export function Conta() {
  const t = useT();
  const { pessoa } = useEu();
  const itens: [string, ReactNode][] = [
    [t(T.nome), pessoa.nome],
    [t(T.usuario), pessoa.login],
    [t(T.papel), t(papeis[pessoa.papel])],
    [
      t(T.jogador),
      pessoa.jogador === null ? (
        t(T.semJogador)
      ) : (
        <span className="com-foto">
          <AvatarDaConta nome={pessoa.jogador} jogador={pessoa.jogador} />
          {pessoa.jogador}
        </span>
      ),
    ],
  ];
  return (
    <>
      <Cabeca titulo={t(T.titulo)} />
      <div className="co-grade">
        <section className="cartao">
          <div className="cab">
            <h2>{t(T.perfil)}</h2>
          </div>
          <dl className="ficha">
            {itens.map(([nome, valor]) => (
              <div key={nome}>
                <dt>{nome}</dt>
                <dd>{valor}</dd>
              </div>
            ))}
          </dl>
        </section>
        <Senha />
        <Sair />
        <section className="cartao co-idioma">
          <h2>{t(T.idioma)}</h2>
          <div className="en-topo">
            <Idioma />
            <Tema />
          </div>
        </section>
      </div>
    </>
  );
}

/** Trocar a senha: a regra da senha nova aparece enquanto se digita (a mesma que o servidor confere). */
function Senha() {
  const t = useT();
  const { lingua } = useLingua();
  const { pessoa } = useEu();
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [tentou, setTentou] = useState(false);
  const [mandando, setMandando] = useState(false);
  const [erro, setErro] = useState<ErroDaApi | null>(null);
  const [trocada, setTrocada] = useState(false);
  const [recusada, setRecusada] = useState<{ senha: string; texto: string } | null>(null);
  const problema = problemaDaSenha(nova, pessoa.login, pessoa.nome);
  const erroDaNova = problema ? ERROS[problema][lingua] : recusada?.senha === nova ? recusada.texto : null;

  const mandar = async (evento: FormEvent) => {
    evento.preventDefault();
    setTentou(true);
    setTrocada(false);
    if (mandando || erroDaNova || !atual) return;
    setMandando(true);
    setErro(null);
    try {
      await pedir('/api/minha-senha', { corpo: { atual, nova } });
      setAtual('');
      setNova('');
      setTentou(false);
      setTrocada(true);
    } catch (e) {
      const recusa = comoErro(e);
      // o que é problema da senha nova aparece embaixo do campo dela
      if (recusa.codigo !== 'rede' && recusa.codigo.startsWith('senha_') && recusa.codigo !== 'senha_atual_errada') setRecusada({ senha: nova, texto: ERROS[recusa.codigo][lingua] });
      else setErro(recusa);
    }
    setMandando(false);
  };

  return (
    <section className="cartao co-senha">
      <div className="cab">
        <h2>{t(T.senha)}</h2>
      </div>
      <form className="co-form" noValidate onSubmit={(e) => void mandar(e)}>
        {/* o usuário, escondido, é para o gerenciador de senhas guardar a senha nova na conta certa */}
        <input className="so-leitor" type="text" name="usuario" autoComplete="username" value={pessoa.login} readOnly tabIndex={-1} aria-hidden="true" />
        <CampoDeSenha rotulo={t(T.senhaAtual)} name="atual" autoComplete="current-password" required value={atual} onChange={(e) => setAtual(e.target.value)} />
        <CampoDeSenha
          rotulo={t(T.senhaNova)}
          name="nova"
          autoComplete="new-password"
          required
          ajuda={t(E.senhaAjuda)}
          erro={(tentou || nova.length >= 10) && erroDaNova ? erroDaNova : null}
          value={nova}
          onChange={(e) => setNova(e.target.value)}
        />
        {erro && <Erro erro={erro} />}
        {trocada && (
          <p className="recado-ok" role="status">
            {t(T.trocada)}
          </p>
        )}
        <Botao variante="primario" type="submit" disabled={mandando} aria-busy={mandando || undefined}>
          {t(T.trocar)}
        </Botao>
      </form>
    </section>
  );
}

function Sair() {
  const t = useT();
  const { sair, saiu } = useSessao();
  const [perguntar, setPerguntar] = useState(false);
  const [erro, setErro] = useState<ErroDaApi | null>(null);
  return (
    <section className="cartao co-sair">
      <div className="cab">
        <h2>{t(T.aparelhos)}</h2>
      </div>
      {erro && <Erro erro={erro} />}
      <div className="co-botoes">
        <Botao onClick={() => void sair()}>
          <IconeSair />
          {t(T.sairDaqui)}
        </Botao>
        <Botao onClick={() => setPerguntar(true)}>{t(T.sairDeTodos)}</Botao>
      </div>
      <Janela
        aberta={perguntar}
        titulo={t(T.sairDeTodosTitulo)}
        confirmar={t(T.aparelhos)}
        perigo
        aoConfirmar={() => {
          setPerguntar(false);
          pedir('/api/sair-de-todos', { corpo: {} }).then(saiu, (e: unknown) => setErro(comoErro(e)));
        }}
        aoFechar={() => setPerguntar(false)}
      >
        <p>{t(T.sairDeTodosTexto)}</p>
      </Janela>
    </section>
  );
}
