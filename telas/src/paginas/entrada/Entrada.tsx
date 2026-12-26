import { useCallback, useState } from 'react';
import type { RespostaEu } from '../../../../shared/contrato';
import { Botao } from '../../componentes/Botao';
import { Carregando, Erro } from '../../componentes/Estados';
import { IconeAlerta, IconeEscudo } from '../../componentes/Icones';
import { Seg } from '../../componentes/Seg';
import { CAMINHOS, semBarraNoFim } from '../../nucleo/destinos';
import { useT } from '../../nucleo/lingua';
import { navegar, useEndereco } from '../../nucleo/rota';
import { type Sessao, useSessao } from '../../nucleo/sessao';
import { comum } from '../../textos/comum';
import { entrada as E } from '../../textos/entrada';
import { type Credencial, Entrar } from './Entrar';
import { Esperando, Parada } from './Esperando';
import { TelaDividida, TelaSozinha } from './Molduras';
import { PedirAcesso } from './PedirAcesso';
import { SenhaNova } from './SenhaNova';

type Parou = { estado: 'esperando'; credencial: Credencial } | { estado: 'bloqueado' | 'recusado' };

const DE_ENTRADA: readonly string[] = [CAMINHOS.entrar, CAMINHOS.criarConta, CAMINHOS.novaSenha, CAMINHOS.instalar];

/**
 * Tudo o que aparece antes de entrar. Nenhum dado do time passa por aqui: os dados só são pedidos depois que o
 * servidor diz quem a pessoa é.
 */
export function Entrada({ sessao }: { sessao: Exclude<Sessao, { fase: 'dentro' }> }) {
  const t = useT();
  const { entrou, olhar } = useSessao();
  const { caminho, busca } = useEndereco();
  const limpo = semBarraNoFim(caminho);
  const [parou, setParou] = useState<Parou | null>(null);
  const [senhaTrocada, setSenhaTrocada] = useState(false);
  /** Para onde a pessoa queria ir quando caiu na entrada (um link com filtros, por exemplo). */
  const [destino] = useState(() => (DE_ENTRADA.includes(limpo) ? '/' : caminho + busca));

  const aoEntrar = useCallback(
    (eu: RespostaEu) => {
      navegar(destino, { trocar: true });
      entrou(eu);
    },
    [destino, entrou],
  );
  const aoSair = useCallback(() => {
    setParou(null);
    navegar(CAMINHOS.entrar, { trocar: true });
  }, []);
  const aoMudar = useCallback((estado: 'bloqueado' | 'recusado') => setParou({ estado }), []);

  if (sessao.fase === 'olhando') return <Carregando />;
  if (sessao.fase === 'fora') {
    return (
      <TelaSozinha titulo={t(E.foraTitulo)} icone={<IconeAlerta />}>
        <Erro erro={sessao.erro} />
        <div className="espera-bts">
          <Botao variante="primario" onClick={olhar}>
            {t(comum.tentarDeNovo)}
          </Botao>
        </div>
      </TelaSozinha>
    );
  }
  if (sessao.fase === 'sem-configuracao') {
    return (
      <TelaSozinha titulo={t(E.semConfiguracaoTitulo)} icone={<IconeAlerta />}>
        <p>{t(E.semConfiguracaoTexto)}</p>
      </TelaSozinha>
    );
  }
  // sem administrador ainda, qualquer endereço leva à criação do primeiro; depois, só /instalar (sem link em lugar nenhum)
  if (sessao.fase === 'instalar' || limpo === CAMINHOS.instalar) {
    return (
      <TelaDividida titulo={t(E.instalarTitulo)}>
        <div className="en-titulo">
          <h2>{t(E.instalarTitulo)}</h2>
          <p>{t(E.instalarTexto)}</p>
        </div>
        <PedirAcesso modo="instalar" aoEntrar={aoEntrar} />
      </TelaDividida>
    );
  }

  if (parou?.estado === 'esperando') return <Esperando credencial={parou.credencial} aoEntrar={aoEntrar} aoMudar={aoMudar} aoSair={aoSair} />;
  if (parou) return <Parada estado={parou.estado} aoSair={aoSair} />;

  if (limpo === CAMINHOS.novaSenha) {
    return (
      <SenhaNova
        aoTrocar={() => {
          setSenhaTrocada(true);
          navegar(CAMINHOS.entrar, { trocar: true });
        }}
      />
    );
  }

  const modo = limpo === CAMINHOS.criarConta ? 'pedir' : 'entrar';
  return (
    <TelaDividida titulo={t(modo === 'pedir' ? E.pedirAcesso : E.entrar)}>
      <Seg
        rotulo={t(E.entrar)}
        valor={modo}
        aoMudar={(v) => navegar(v === 'pedir' ? CAMINHOS.criarConta : CAMINHOS.entrar, { trocar: true })}
        opcoes={[
          { valor: 'entrar', nome: t(E.entrar) },
          { valor: 'pedir', nome: t(E.pedirAcesso) },
        ]}
      />
      {modo === 'entrar' ? (
        <Entrar aoEntrar={aoEntrar} aoParar={(estado, credencial) => setParou(estado === 'esperando' ? { estado, credencial } : { estado })} recado={senhaTrocada ? t(E.senhaTrocada) : undefined} aviso={sessao.caiu && !senhaTrocada ? t(E.sessaoAcabou) : undefined} />
      ) : (
        <PedirAcesso modo="cadastro" aoPedir={(credencial) => setParou({ estado: 'esperando', credencial })} />
      )}
      <p className="aviso-adm">
        <IconeEscudo />
        {t(E.avisoAdmin)}
      </p>
    </TelaDividida>
  );
}
