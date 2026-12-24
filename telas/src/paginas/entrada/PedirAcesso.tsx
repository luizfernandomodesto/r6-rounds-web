import { type FormEvent, useState } from 'react';
import type { PapelDoPedido, RespostaEu } from '../../../../shared/contrato';
import { ERROS } from '../../../../shared/mensagens';
import { problemaDaSenha } from '../../../../shared/senha';
import { Botao } from '../../componentes/Botao';
import { Campo } from '../../componentes/Campo';
import { Erro } from '../../componentes/Estados';
import { comoErro, type ErroDaApi, pedir } from '../../nucleo/api';
import { arrumarLogin, problemaDoLogin, problemaDoNome } from '../../nucleo/cadastro';
import { useLingua, useT } from '../../nucleo/lingua';
import { entrada as E } from '../../textos/entrada';
import { CampoDeSenha } from './CampoDeSenha';
import type { Credencial } from './Entrar';
import { EscolhaDoPapel } from './EscolhaDoPapel';

type Props =
  | { modo: 'cadastro'; aoPedir: (credencial: Credencial) => void }
  /** O primeiro administrador: o mesmo formulário, mais o código de instalação; ao dar certo, já entra. */
  | { modo: 'instalar'; aoEntrar: (eu: RespostaEu) => void };

const ERROS_DE_SENHA = ['senha_curta', 'senha_longa', 'senha_parecida', 'senha_comum'] as const;
type ErroDeSenha = (typeof ERROS_DE_SENHA)[number];
const ehErroDeSenha = (codigo: string): codigo is ErroDeSenha => (ERROS_DE_SENHA as readonly string[]).includes(codigo);

export function PedirAcesso(props: Props) {
  const t = useT();
  const { lingua } = useLingua();
  const instalar = props.modo === 'instalar';
  const [codigo, setCodigo] = useState('');
  const [nome, setNome] = useState('');
  const [login, setLogin] = useState('');
  const [senha, setSenha] = useState('');
  const [papel, setPapel] = useState<PapelDoPedido | ''>('');
  const [tentou, setTentou] = useState(false);
  const [mandando, setMandando] = useState(false);
  const [erro, setErro] = useState<ErroDaApi | null>(null);
  /** A senha que o servidor recusou (a lista das mais usadas só existe lá). */
  const [recusada, setRecusada] = useState<{ senha: string; codigo: ErroDeSenha } | null>(null);

  const erroDoNome = problemaDoNome(nome);
  const erroDoLogin = problemaDoLogin(login);
  const faltaOPapel = !instalar && papel === '';
  const codigoDaSenha = problemaDaSenha(senha, arrumarLogin(login), nome.trim()) ?? (recusada?.senha === senha ? recusada.codigo : null);
  const erroDaSenha = codigoDaSenha && ERROS[codigoDaSenha][lingua];

  const mandar = async (evento: FormEvent) => {
    evento.preventDefault();
    setTentou(true);
    if (mandando || erroDoNome || erroDoLogin || codigoDaSenha || faltaOPapel) return;
    setMandando(true);
    setErro(null);
    const credencial = { login: arrumarLogin(login), senha };
    try {
      if (props.modo === 'instalar') {
        props.aoEntrar(await pedir<RespostaEu>('/api/instalar', { corpo: { codigo: codigo.trim(), nome: nome.trim(), ...credencial }, quieto: true }));
      } else {
        await pedir('/api/cadastro', { corpo: { nome: nome.trim(), papel, ...credencial }, quieto: true });
        props.aoPedir(credencial);
      }
    } catch (e) {
      const recusa = comoErro(e);
      if (ehErroDeSenha(recusa.codigo)) setRecusada({ senha, codigo: recusa.codigo });
      else setErro(recusa);
      setMandando(false);
    }
  };

  return (
    <form noValidate onSubmit={(e) => void mandar(e)}>
      {erro && <Erro erro={erro} />}
      {instalar && <CampoDeSenha rotulo={t(E.codigo)} name="codigo" autoComplete="off" required value={codigo} onChange={(e) => setCodigo(e.target.value)} />}
      <Campo rotulo={t(E.nome)} type="text" name="nome" autoComplete="name" required maxLength={60} ajuda={t(E.nomeAjuda)} erro={tentou && erroDoNome ? t(erroDoNome) : null} value={nome} onChange={(e) => setNome(e.target.value)} />
      {!instalar && <EscolhaDoPapel valor={papel} aoMudar={setPapel} erro={tentou && faltaOPapel ? t(E.papelFalta) : null} />}
      <Campo
        rotulo={t(E.usuario)}
        type="text"
        name="usuario"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        maxLength={60}
        ajuda={t(E.usuarioAjuda)}
        erro={tentou && erroDoLogin ? t(erroDoLogin) : null}
        value={login}
        onChange={(e) => setLogin(e.target.value)}
      />
      <CampoDeSenha
        rotulo={t(E.senha)}
        name="senha"
        autoComplete="new-password"
        required
        ajuda={t(E.senhaAjuda)}
        erro={(tentou || senha.length >= 10) && erroDaSenha ? erroDaSenha : null}
        value={senha}
        onChange={(e) => setSenha(e.target.value)}
      />
      <Botao variante="primario" grande type="submit" disabled={mandando} aria-busy={mandando || undefined}>
        {t(instalar ? E.criarAdministrador : E.enviarPedido)}
      </Botao>
    </form>
  );
}
