import { useCallback, useEffect, useRef, useState } from 'react';
import type { RespostaEu } from '../../../../shared/contrato';
import { Botao } from '../../componentes/Botao';
import { Erro } from '../../componentes/Estados';
import { IconeCadeado, IconeRelogio } from '../../componentes/Icones';
import { comoErro, type ErroDaApi, pedir } from '../../nucleo/api';
import { proximaOlhada } from '../../nucleo/espera';
import { useT } from '../../nucleo/lingua';
import { comum } from '../../textos/comum';
import { entrada as E } from '../../textos/entrada';
import type { Credencial } from './Entrar';
import { TelaSozinha } from './Molduras';

interface Props {
  /** O usuário e a senha que a pessoa acabou de digitar. Ficam só na memória desta página, nunca no navegador. */
  credencial: Credencial;
  aoEntrar: (eu: RespostaEu) => void;
  aoMudar: (estado: 'bloqueado' | 'recusado') => void;
  aoSair: () => void;
}

/**
 * Conta esperando o administrador aceitar. A página tenta entrar sozinha de tempos em tempos (só com a aba à vista);
 * quando o administrador aceita, ela abre o site sem a pessoa fazer nada.
 */
export function Esperando({ credencial, aoEntrar, aoMudar, aoSair }: Props) {
  const t = useT();
  const [desde] = useState(() => Date.now());
  const olhando = useRef(false);
  /** false = parou de olhar sozinha (passou o tempo, o servidor pediu para esperar, ou a senha não é desta conta). */
  const [sozinha, setSozinha] = useState(true);
  const [aviso, setAviso] = useState<'nada' | 'olhando' | 'ainda-nao'>('nada');
  const [erro, setErro] = useState<ErroDaApi | null>(null);

  const olhar = useCallback(
    async (naMao: boolean) => {
      if (olhando.current) return;
      olhando.current = true;
      if (naMao) {
        setAviso('olhando');
        setErro(null);
      }
      try {
        aoEntrar(await pedir<RespostaEu>('/api/entrar', { corpo: credencial, quieto: true }));
        return;
      } catch (e) {
        const recusa = comoErro(e);
        if (recusa.codigo === 'bloqueado' || recusa.codigo === 'recusado') aoMudar(recusa.codigo);
        else if (recusa.codigo === 'esperando') setAviso(naMao ? 'ainda-nao' : 'nada');
        else {
          // usuário que já existia com outra senha, muitas tentativas, sem rede: não insiste sozinha
          if (recusa.codigo !== 'rede') setSozinha(false);
          setAviso(naMao && recusa.codigo === 'login_ou_senha' ? 'ainda-nao' : 'nada');
          if (naMao && recusa.codigo !== 'login_ou_senha') setErro(recusa);
        }
      } finally {
        olhando.current = false;
      }
    },
    [credencial, aoEntrar, aoMudar],
  );

  useEffect(() => {
    if (!sozinha) return;
    let relogio = 0;
    const marcar = () => {
      const quanto = proximaOlhada(Date.now() - desde);
      if (quanto === null) {
        setSozinha(false);
        return;
      }
      relogio = window.setTimeout(() => {
        if (document.visibilityState === 'visible') void olhar(false);
        marcar();
      }, quanto);
    };
    marcar();
    // voltou para a aba (por exemplo, depois de avisar o administrador): olha na hora
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') void olhar(false);
    };
    document.addEventListener('visibilitychange', aoVoltar);
    return () => {
      window.clearTimeout(relogio);
      document.removeEventListener('visibilitychange', aoVoltar);
    };
  }, [sozinha, olhar, desde]);

  return (
    <TelaSozinha titulo={t(E.esperandoTitulo)} icone={<IconeRelogio />}>
      <p>{t(E.esperandoComo, { login: credencial.login })}</p>
      <p>{t(sozinha ? E.abreSozinha : E.abreNaMao)}</p>
      {erro && <Erro erro={erro} />}
      <div className="espera-bts">
        <Botao variante="primario" disabled={aviso === 'olhando'} onClick={() => void olhar(true)}>
          {t(E.conferirDeNovo)}
        </Botao>
        <Botao onClick={aoSair}>{t(comum.sair)}</Botao>
      </div>
      <p className="espera-nota" role="status">
        {aviso === 'olhando' ? t(E.conferindo) : aviso === 'ainda-nao' ? t(E.aindaNao) : ''}
      </p>
    </TelaSozinha>
  );
}

/** Conta bloqueada ou pedido recusado: o que aconteceu e com quem falar. Nada mais. */
export function Parada({ estado, aoSair }: { estado: 'bloqueado' | 'recusado'; aoSair: () => void }) {
  const t = useT();
  return (
    <TelaSozinha titulo={t(estado === 'bloqueado' ? E.bloqueadoTitulo : E.recusadoTitulo)} icone={<IconeCadeado />}>
      <p>{t(E.falarComAdmin)}</p>
      <div className="espera-bts">
        <Botao onClick={aoSair}>{t(E.voltar)}</Botao>
      </div>
    </TelaSozinha>
  );
}
