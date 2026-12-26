import { type FormEvent, useState } from 'react';
import type { RespostaEu } from '../../../../shared/contrato';
import { Botao } from '../../componentes/Botao';
import { Campo } from '../../componentes/Campo';
import { Aviso, Erro } from '../../componentes/Estados';
import { comoErro, type ErroDaApi, pedir } from '../../nucleo/api';
import { arrumarLogin } from '../../nucleo/cadastro';
import { useT } from '../../nucleo/lingua';
import { entrada as E } from '../../textos/entrada';
import { CampoDeSenha } from './CampoDeSenha';

export interface Credencial {
  login: string;
  senha: string;
}

interface Props {
  aoEntrar: (eu: RespostaEu) => void;
  /** A conta existe, a senha está certa, mas o administrador ainda não aceitou (ou bloqueou, ou recusou). */
  aoParar: (estado: 'esperando' | 'bloqueado' | 'recusado', credencial: Credencial) => void;
  /** Um recado em cima do formulário ("Senha trocada"). */
  recado?: string | undefined;
  /** Por que a pessoa voltou para cá ("Sessão encerrada"). */
  aviso?: string | undefined;
}

export function Entrar({ aoEntrar, aoParar, recado, aviso }: Props) {
  const t = useT();
  const [login, setLogin] = useState('');
  const [senha, setSenha] = useState('');
  const [mandando, setMandando] = useState(false);
  const [erro, setErro] = useState<ErroDaApi | null>(null);

  const mandar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (mandando) return;
    setMandando(true);
    setErro(null);
    const credencial = { login: arrumarLogin(login), senha };
    try {
      aoEntrar(await pedir<RespostaEu>('/api/entrar', { corpo: credencial, quieto: true }));
    } catch (e) {
      const recusa = comoErro(e);
      if (recusa.codigo === 'esperando' || recusa.codigo === 'bloqueado' || recusa.codigo === 'recusado') aoParar(recusa.codigo, credencial);
      else setErro(recusa);
      setMandando(false);
    }
  };

  return (
    <form className="f-entrar" onSubmit={(e) => void mandar(e)}>
      {recado && !erro && (
        <p className="recado-ok" role="status">
          {recado}
        </p>
      )}
      {aviso && !erro && <Aviso>{aviso}</Aviso>}
      {erro && <Erro erro={erro} />}
      <Campo rotulo={t(E.usuario)} type="text" name="usuario" autoComplete="username" autoCapitalize="none" spellCheck={false} required value={login} onChange={(e) => setLogin(e.target.value)} />
      <CampoDeSenha rotulo={t(E.senha)} name="senha" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
      <Botao variante="primario" grande type="submit" disabled={mandando} aria-busy={mandando || undefined}>
        {t(E.entrar)}
      </Botao>
    </form>
  );
}
