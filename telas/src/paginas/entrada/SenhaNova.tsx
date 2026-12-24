import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { ERROS } from '../../../../shared/mensagens';
import { problemaDaSenha } from '../../../../shared/senha';
import { Botao } from '../../componentes/Botao';
import { Carregando, Erro } from '../../componentes/Estados';
import { IconeCadeado } from '../../componentes/Icones';
import { comoErro, ErroDaApi, pedir } from '../../nucleo/api';
import { CAMINHOS } from '../../nucleo/destinos';
import { useLingua, useT } from '../../nucleo/lingua';
import { Link } from '../../nucleo/rota';
import { entrada as E } from '../../textos/entrada';
import { CampoDeSenha } from './CampoDeSenha';
import { TelaSozinha } from './Molduras';

interface Dono {
  nome: string;
  login: string;
}

/** O código vem depois do "#" do link. Sai da barra de endereço na hora, para não ficar no histórico nem em print. */
function pegarCodigo(): string {
  const codigo = window.location.hash.replace(/^#/, '');
  if (codigo) window.history.replaceState(null, '', CAMINHOS.novaSenha);
  return codigo;
}

/** Senha nova pelo link que o administrador mandou. Ao trocar, a pessoa não entra sozinha: vai para a entrada. */
export function SenhaNova({ aoTrocar }: { aoTrocar: () => void }) {
  const t = useT();
  const { lingua } = useLingua();
  const [codigo] = useState(pegarCodigo);
  const [dono, setDono] = useState<Dono | null>(null);
  const [erroDoLink, setErroDoLink] = useState<ErroDaApi | null>(null);
  const [senha, setSenha] = useState('');
  const [tentou, setTentou] = useState(false);
  const [mandando, setMandando] = useState(false);
  const [erro, setErro] = useState<ErroDaApi | null>(null);
  const [recusada, setRecusada] = useState<{ senha: string; texto: string } | null>(null);

  useEffect(() => {
    if (!codigo) return;
    let vale = true;
    pedir<Dono>('/api/senha-nova/conferir', { corpo: { codigo }, quieto: true })
      .then((achado) => vale && setDono(achado))
      .catch((e: unknown) => vale && setErroDoLink(comoErro(e)));
    return () => {
      vale = false;
    };
  }, [codigo]);

  const voltar = (
    <p className="espera-nota">
      <Link className="link" para={CAMINHOS.entrar}>
        {t(E.irParaEntrar)}
      </Link>
    </p>
  );

  const moldura = (conteudo: ReactNode) => (
    <TelaSozinha titulo={t(E.senhaNovaTitulo)} icone={<IconeCadeado />}>
      {conteudo}
      {voltar}
    </TelaSozinha>
  );

  if (!codigo || erroDoLink) return moldura(<Erro erro={erroDoLink ?? new ErroDaApi('link_invalido')} />);
  if (!dono) return moldura(<Carregando />);

  const codigoDoErro = problemaDaSenha(senha, dono.login, dono.nome);
  const erroDaSenha = codigoDoErro ? ERROS[codigoDoErro][lingua] : recusada?.senha === senha ? recusada.texto : null;

  const mandar = async (evento: FormEvent) => {
    evento.preventDefault();
    setTentou(true);
    if (mandando || erroDaSenha) return;
    setMandando(true);
    setErro(null);
    try {
      await pedir('/api/senha-nova', { corpo: { codigo, senha }, quieto: true });
      aoTrocar();
    } catch (e) {
      const recusa = comoErro(e);
      if (recusa.codigo.startsWith('senha_') && recusa.codigo !== 'rede') setRecusada({ senha, texto: ERROS[recusa.codigo][lingua] });
      else setErro(recusa);
      setMandando(false);
    }
  };

  return moldura(
    <form className="f-senha-nova" noValidate onSubmit={(e) => void mandar(e)}>
      <p>{t(E.senhaNovaPara, { nome: dono.nome, login: dono.login })}</p>
      {erro && <Erro erro={erro} />}
      {/* o campo do usuário, escondido, é para o gerenciador de senhas guardar a senha nova na conta certa */}
      <input className="so-leitor" type="text" name="usuario" autoComplete="username" value={dono.login} readOnly tabIndex={-1} aria-hidden="true" />
      <CampoDeSenha
        rotulo={t(E.senhaNova)}
        name="senha"
        autoComplete="new-password"
        required
        ajuda={t(E.senhaAjuda)}
        erro={(tentou || senha.length >= 10) && erroDaSenha ? erroDaSenha : null}
        value={senha}
        onChange={(e) => setSenha(e.target.value)}
      />
      <Botao variante="primario" grande type="submit" disabled={mandando} aria-busy={mandando || undefined}>
        {t(E.salvarSenha)}
      </Botao>
    </form>,
  );
}
