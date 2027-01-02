import { type ReactNode, useEffect, useState } from 'react';
import { Botao } from './componentes/Botao';
import { Carregando, Erro, Vazio } from './componentes/Estados';
import { Moldura } from './componentes/Moldura';
import { SeQuebrar } from './componentes/SeQuebrar';
import { CAMINHOS, type Destino, semBarraNoFim } from './nucleo/destinos';
import { ComDados, useDados } from './nucleo/dados';
import { soComuns } from './nucleo/filtros';
import { ComLingua, useT } from './nucleo/lingua';
import { Link, navegar, useEndereco } from './nucleo/rota';
import { ComSessao, useEu, useSessao } from './nucleo/sessao';
import { ComPool } from './nucleo/usePool';
import { useVisao } from './nucleo/visao';
import { Conta } from './paginas/conta/Conta';
import { Entrada } from './paginas/entrada/Entrada';
import { Goals } from './paginas/goals/Goals';
import { Inicio, type PaginaDeDados } from './paginas/inicio/Inicio';
import { Jogadores } from './paginas/jogadores/Jogadores';
import { Mapas } from './paginas/mapas/Mapas';
import { Partidas } from './paginas/partidas/Partidas';
import { Pessoas } from './paginas/pessoas/Pessoas';
import { Rounds } from './paginas/rounds/Rounds';
import { Tabelas } from './paginas/rounds/Tabelas';
import { UmRound } from './paginas/rounds/UmRound';
import { Stats } from './paginas/stats/Stats';
import { Strats } from './paginas/strats/Strats';
import { Visao } from './paginas/visao/Visao';
import { BuscaDeVods } from './paginas/vods/BuscaDeVods';
import { NOME_DO_SITE } from './planilha/nomes';
import { comum } from './textos/comum';
import { conta } from './textos/conta';
import { jogadores } from './textos/jogadores';
import { mapas } from './textos/mapas';
import { partidas } from './textos/partidas';
import { pessoas } from './textos/pessoas';
import { rounds } from './textos/rounds';
import { statsPage } from './textos/statsPage';
import { strats } from './textos/strats';
import type { Texto } from './textos/tipos';
import { visao } from './textos/visao';
import { vods } from './textos/vods';
import { destinoDoVideoAntigo } from './video/youtube';

export function App() {
  // o endereço de quando o vídeo tocava dentro do site (uma guia ou um favorito daquele tempo) leva ao mesmo segundo no YouTube
  const [paraFora] = useState(() => (semBarraNoFim(window.location.pathname) === CAMINHOS.video ? destinoDoVideoAntigo(window.location) : null));
  useEffect(() => {
    if (paraFora !== null) window.location.replace(paraFora);
  }, [paraFora]);
  if (paraFora !== null) return null;
  return (
    <ComLingua>
      <SeQuebrar>
        <ComSessao>
          <Porta />
        </ComSessao>
      </SeQuebrar>
    </ComLingua>
  );
}

/** Antes de entrar, só as páginas de entrada. Os dados do time só são pedidos depois que o servidor diz quem a pessoa é. */
function Porta() {
  const { sessao } = useSessao();
  const { caminho } = useEndereco();
  const limpo = semBarraNoFim(caminho);
  // o primeiro administrador e a senha nova abrem sempre, mesmo para quem já está dentro
  const sempreAbre = limpo === CAMINHOS.instalar || limpo === CAMINHOS.novaSenha;
  if (sessao.fase !== 'dentro') return <Entrada sessao={sessao} />;
  if (sempreAbre) return <Entrada sessao={{ fase: 'deslogado' }} />;
  // o administrador vendo como Player ou Staff: a troca recomeça a página, e nada do que ele via antes fica nela
  return (
    <ComDados key={sessao.eu.vendo ? sessao.eu.pessoa.papel : 'propria'}>
      <Site />
    </ComDados>
  );
}

interface Rota {
  destino: Destino | null;
  titulo: Texto;
  classe: string;
  soAdmin?: boolean;
  /** Página que usa os números: espera os dados. */
  comDados?: (p: PaginaDeDados) => ReactNode;
  semDados?: () => ReactNode;
}

const ROTAS: Record<string, Rota> = {
  [CAMINHOS.inicio]: { destino: 'inicio', titulo: comum.inicio, classe: 'pg-home', comDados: (p) => <Inicio {...p} /> },
  [CAMINHOS.vods]: { destino: 'vods', titulo: vods.titulo, classe: 'pg-vods', comDados: (p) => <BuscaDeVods {...p} /> },
  [CAMINHOS.todosOsMapas]: { destino: 'mapas', titulo: mapas.titulo, classe: 'pg-mapa', comDados: (p) => <Mapas {...p} /> },
  [CAMINHOS.mapas]: { destino: 'mapas', titulo: mapas.titulo, classe: 'pg-mapa', comDados: (p) => <Mapas {...p} /> },
  [CAMINHOS.strats]: { destino: 'strats', titulo: strats.titulo, classe: 'pg-strats', comDados: (p) => <Strats {...p} /> },
  [CAMINHOS.jogadores]: { destino: 'jogadores', titulo: jogadores.titulo, classe: 'pg-jogador', comDados: (p) => <Jogadores {...p} /> },
  [CAMINHOS.rounds]: { destino: 'rounds', titulo: rounds.titulo, classe: 'pg-rounds pg-lista', comDados: (p) => <Rounds {...p} /> },
  [CAMINHOS.round]: { destino: 'rounds', titulo: rounds.titulo, classe: 'pg-rounds pg-um-round', comDados: (p) => <UmRound {...p} /> },
  [CAMINHOS.tabelaDeRounds]: { destino: 'rounds', titulo: rounds.tabelaCompleta, classe: 'pg-rounds pg-tabela-rounds', comDados: (p) => <Tabelas {...p} /> },
  // os goals não vêm da planilha: a tela abre mesmo sem ela
  [CAMINHOS.goals]: { destino: 'goals', titulo: comum.goals, classe: 'pg-goals', semDados: () => <Goals /> },
  // as partidas oficiais também não
  [CAMINHOS.partidas]: { destino: 'partidas', titulo: partidas.titulo, classe: 'pg-partidas', semDados: () => <Partidas /> },
  // stats agregados do r6tv.online: também não vêm da planilha
  [CAMINHOS.stats]: { destino: 'stats', titulo: statsPage.titulo, classe: 'pg-stats', semDados: () => <Stats /> },
  [CAMINHOS.pessoas]: { destino: null, titulo: pessoas.titulo, classe: 'pg-pessoas', soAdmin: true, semDados: () => <Pessoas /> },
  [CAMINHOS.visao]: { destino: null, titulo: visao.titulo, classe: 'pg-visao', soAdmin: true, semDados: () => <Visao /> },
  [CAMINHOS.conta]: { destino: null, titulo: conta.titulo, classe: 'pg-conta', semDados: () => <Conta /> },
};

function Site() {
  const t = useT();
  const { caminho, busca } = useEndereco();
  const limpo = semBarraNoFim(caminho);
  const { pessoa, vendo } = useEu();
  const achada = Object.hasOwn(ROTAS, limpo) ? ROTAS[limpo] : undefined;
  const rota = achada && (!achada.soAdmin || pessoa.papel === 'admin') ? achada : undefined;

  // quem acabou de entrar (ou abriu o site com a primeira tela escondida para a conta) vai para a primeira tela que ela vê
  const { abre, menu } = useVisao();
  const primeira = menu[0]?.caminho;
  const deEntrada = limpo === CAMINHOS.entrar || limpo === CAMINHOS.criarConta;
  // a lista de duelos saiu do site: o link guardado dela abre a de rounds, com os mesmos filtros
  const deDuelos = limpo === '/rounds/duels';
  // o administrador estava numa tela que o Player ou o Staff não abre: vai para a primeira que eles veem
  const semEla = vendo === true && ((achada !== undefined && !rota) || !abre(limpo));
  const paraOutra = deEntrada || deDuelos || ((semEla || (limpo === CAMINHOS.inicio && !abre(limpo))) && primeira !== undefined);
  const destino = deDuelos ? CAMINHOS.rounds + busca : (primeira ?? CAMINHOS.inicio) + (deEntrada ? '' : soComuns(busca));
  useEffect(() => {
    if (paraOutra) navegar(destino, { trocar: true });
  }, [paraOutra, destino]);

  const titulo = t(rota?.titulo ?? comum.naoAchei);
  useEffect(() => {
    document.title = `${titulo} · ${NOME_DO_SITE}`;
  }, [titulo]);

  if (paraOutra) return null;
  return (
    <Moldura ativo={rota?.destino ?? null} classe={rota?.classe}>
      {!rota ? <NaoAchada /> : !abre(limpo) ? <Escondida /> : rota.comDados ? <ComNumeros pagina={rota.comDados} titulo={titulo} /> : rota.semDados?.()}
    </Moldura>
  );
}

/** O link para a primeira tela que esta conta vê. */
function ParaAPrimeira() {
  const t = useT();
  const { busca } = useEndereco();
  const primeira = useVisao().menu[0];
  if (!primeira) return null;
  return (
    <Link className="link" para={primeira.caminho + soComuns(busca)}>
      {t(comum[primeira.id])}
    </Link>
  );
}

function NaoAchada() {
  const t = useT();
  return <Vazio titulo={t(comum.naoAchei)} acao={<ParaAPrimeira />} />;
}

/** Um link para uma tela que o administrador escondeu desta conta (ou nenhuma tela à vista). */
function Escondida() {
  const t = useT();
  return <Vazio titulo={t(comum.telaEscondida)} acao={<ParaAPrimeira />} />;
}

/** Espera os dados da planilha e mostra a página. */
function ComNumeros({ pagina, titulo }: { pagina: (p: PaginaDeDados) => ReactNode; titulo: string }) {
  const t = useT();
  const { estado, tentarDeNovo } = useDados();
  if (estado.fase !== 'pronto') {
    return (
      <>
        <h1 className="so-leitor">{titulo}</h1>
        {estado.fase === 'carregando' && <Carregando texto={t(comum.carregandoOsDados)} />}
        {estado.fase === 'vazio' && (
          <Vazio titulo={t(comum.semDadosTitulo)} acao={<Botao onClick={tentarDeNovo}>{t(comum.tentarDeNovo)}</Botao>} />
        )}
        {estado.fase === 'erro' && <Erro titulo={t(comum.naoCarregou)} erro={estado.erro} aoTentar={tentarDeNovo} />}
      </>
    );
  }
  const { dados, tabelas, conferidaEm, agendaAte } = estado;
  return (
    <ComPool dados={dados} tabelas={tabelas}>
      {(doPool) => pagina({ ...doPool, conferidaEm, agendaAte })}
    </ComPool>
  );
}
