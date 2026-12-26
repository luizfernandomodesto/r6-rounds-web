/** Os goals: o que Staff e administradores pedem ao time e a cada jogador, com prazo e progresso. Player só vê. */
import { useEffect, useRef, useState } from 'react';
import { type Anexo, type Goal, mesmoJogador, mexeEmGoals } from '../../../../shared/goals';
import { Botao } from '../../componentes/Botao';
import { Cabeca } from '../../componentes/Cabeca';
import { Carregando, Erro, Vazio } from '../../componentes/Estados';
import { IconeGoals, IconeMais } from '../../componentes/Icones';
import { Janela } from '../../componentes/Janela';
import { coresDosJogadores } from '../../componentes/jogadores';
import { useDados } from '../../nucleo/dados';
import { useT } from '../../nucleo/lingua';
import { useEu } from '../../nucleo/sessao';
import { useNoCelular } from '../../nucleo/useTelaEstreita';
import { useVisao } from '../../nucleo/visao';
import { comum } from '../../textos/comum';
import { filtros as F } from '../../textos/filtros';
import { goals as T } from '../../textos/goals';
import { BlocoDoTime, ColunaDoJogador, Colunas } from './Blocos';
import type { DoQuadro } from './Cartao';
import { abertos, atrasados, diaDeHoje, montarQuadro, valeNoLado } from './contas';
import { FiltrosDosGoals, LadoDosGoals, useEscolhasDosGoals } from './FiltrosDosGoals';
import { Formulario } from './Formulario';
import { type Escrito, guardarRascunho, rascunhoDe } from './rascunho';
import { useGoals } from './useGoals';
import { Visor } from './Visor';

/** A janela aberta: um goal novo (já com o dono escolhido) ou um que existe. `vez` faz cada abertura começar do zero. */
interface Aberto {
  goal: Goal | null;
  para: string | null;
  vez: number;
  /** O que ficou escrito quando ela saiu da tela no meio. */
  escrito?: Escrito;
}

const semFoco = (): boolean => {
  const onde = document.activeElement;
  return !onde || onde === document.body || onde.closest('dialog:not([open])') !== null;
};

const cartaoDe = ({ id }: Goal): HTMLElement | null => document.querySelector(`[data-goal="${id}"]`);

/** O botão que recebe o foco quando o cartão sai do lugar: o do cartão vizinho ou, sem nenhum, o "+" do bloco. */
function perto(goal: Goal, botao: string): () => HTMLElement | null {
  const cartao = cartaoDe(goal);
  const bloco = cartao?.closest('section');
  const vizinho = cartao?.nextElementSibling ?? cartao?.previousElementSibling;
  return () => (vizinho?.isConnected ? vizinho.querySelector<HTMLElement>(botao) : null) ?? bloco?.querySelector<HTMLElement>('.gl-mais') ?? null;
}

export function Goals() {
  const t = useT();
  const { pessoa } = useEu();
  const { ve } = useVisao();
  const { estado } = useDados();
  const noCelular = useNoCelular();
  const { goals, erro, falha, recarregar, guardar, mudarProgresso, apagar, aoErrar } = useGoals();
  const [aberto, setAberto] = useState<Aberto | null>(() => {
    const rascunho = rascunhoDe(pessoa.id);
    return rascunho && { goal: rascunho.goal, para: null, vez: 0, escrito: rascunho.escrito };
  });
  useEffect(() => guardarRascunho(null), []);
  const [apagando, setApagando] = useState<Goal | null>(null);
  const [vendo, setVendo] = useState<Anexo | null>(null);
  /** Quem recebe o foco se o que estava com ele sair da tela com a próxima mudança: sem isto, o teclado recomeça do alto da página. */
  const depois = useRef<(() => HTMLElement | null) | null>(null);
  useEffect(() => {
    const achar = depois.current;
    depois.current = null;
    if (achar && semFoco()) (achar() ?? document.querySelector<HTMLElement>('.gl-criar'))?.focus();
  });

  const comTime = ve('goals.time');
  // sem a planilha (site novo, ela fora do ar) os goals aparecem do mesmo jeito, só de quem já tem algum
  const daPlanilha = estado.fase === 'pronto' ? estado.dados.jogadores.map((j) => j.nome) : [];
  const aVista = ve('goals.outros') ? daPlanilha : ve('goals.jogadores') ? daPlanilha.filter((nome) => pessoa.jogador !== null && mesmoJogador(nome, pessoa.jogador)) : [];
  // sem ninguém para escolher na janela, não há o que criar
  const mexe = mexeEmGoals(pessoa.papel);
  const cria = mexe && (comTime || aVista.length > 0);
  // todos os que têm coluna, sem filtro nenhum
  const colunas = montarQuadro({ goals: goals ?? [], nomes: aVista, meu: pessoa.jogador, para: '' }).colunas.map((c) => c.nome);
  // a cor e as iniciais são as do lugar na planilha, como nas outras telas, mesmo com a coluna em outra ordem
  const naOrdem = [...daPlanilha, ...colunas.filter((nome) => !daPlanilha.includes(nome))];
  const cores = coresDosJogadores(daPlanilha.length > 0 ? daPlanilha : colunas);
  const indiceDe = (nome: string) => naOrdem.indexOf(nome);

  const escolhas = useEscolhasDosGoals(
    colunas.map((nome) => ({ nome, indice: indiceDe(nome) })),
    comTime,
  );
  const quadro = montarQuadro({ goals: (goals ?? []).filter((g) => valeNoLado(g.lado, escolhas.lado)), nomes: aVista, meu: pessoa.jogador, para: escolhas.para });
  const nada = (comTime ? (quadro.time?.length ?? 0) : 0) === 0 && quadro.colunas.every((c) => c.goals.length === 0);
  const vazio = goals !== null && (goals.length === 0 || (escolhas.tem && nada));

  // as colunas vêm da planilha: sem esperar por ela, elas apareceriam depois dos goals
  const pronto = goals !== null && estado.fase !== 'carregando';

  const hoje = diaDeHoje();
  const criar = (para: string | null) => setAberto((antes) => ({ goal: null, para, vez: (antes?.vez ?? 0) + 1 }));
  const doQuadro: DoQuadro = {
    hoje,
    abrir: setVendo,
    acoes: mexe
      ? {
          mudarProgresso: (goal, progresso) => {
            depois.current = perto(goal, 'select');
            mudarProgresso(goal, progresso);
          },
          editar: (goal) => setAberto((antes) => ({ goal, para: goal.jogador, vez: (antes?.vez ?? 0) + 1 })),
          apagar: setApagando,
        }
      : null,
  };
  const botaoNovo = (texto: string) => (
    <Botao variante="primario" className="gl-criar" aria-label={t(T.novo)} onClick={() => criar(null)}>
      <IconeMais />
      {texto}
    </Botao>
  );
  // a conta do alto é a do que está na tela
  const naTela = [...((comTime && quadro.time) || []), ...quadro.colunas.flatMap((c) => c.goals)];
  const nAbertos = abertos(naTela).length;
  const nAtrasados = atrasados(naTela, hoje).length;
  const oQueFalhou = falha?.codigo === 'nao_existe' ? t(T.sumiu) : null;

  return (
    <>
      <Cabeca
        titulo={t(comum.goals)}
        sub={
          <span className="gl-resumo">
            {goals && goals.length > 0 && <span>{t(nAbertos === 1 ? T.umAberto : T.nAbertos, { n: nAbertos })}</span>}
            {nAtrasados > 0 && <b>{t(nAtrasados === 1 ? T.umAtrasado : T.nAtrasados, { n: nAtrasados })}</b>}
          </span>
        }
        lado={cria && goals?.length !== 0 && botaoNovo(t(noCelular ? T.novoCurto : T.novo))}
      >
        <div className="cabeca-f">
          <FiltrosDosGoals escolhas={escolhas} comQuem={!pronto || colunas.length + Number(comTime) > 1} />
        </div>
        {noCelular && <LadoDosGoals filtro={escolhas.filtroDeLado} />}
      </Cabeca>
      {falha && (
        <div className="gl-falha">
          {oQueFalhou ? (
            <p className="aviso" role="alert">
              {oQueFalhou}
            </p>
          ) : (
            <Erro erro={falha} />
          )}
        </div>
      )}
      {!pronto ? (
        erro && !goals ? <Erro erro={erro} aoTentar={recarregar} /> : <Carregando />
      ) : vazio ? (
        <Vazio
          titulo={t(escolhas.tem && goals.length > 0 ? T.vazioComFiltro : T.vazio)}
          icone={<IconeGoals />}
          acao={escolhas.tem && goals.length > 0 ? <Botao onClick={escolhas.limpar}>{t(F.limpar)}</Botao> : cria ? botaoNovo(t(T.novo)) : undefined}
        />
      ) : (
        <div className="gl-quadro">
          {comTime && quadro.time && <BlocoDoTime goals={quadro.time} quadro={doQuadro} aoCriar={mexe ? () => criar(null) : null} />}
          {quadro.colunas.length > 0 && (
            <Colunas>
              {quadro.colunas.map(({ nome, goals: dele }) => (
                <ColunaDoJogador key={nome} nome={nome} indice={indiceDe(nome)} cor={cores[indiceDe(nome)] ?? 'gl-fora'} goals={dele} quadro={doQuadro} aoCriar={mexe && daPlanilha.includes(nome) ? () => criar(nome) : null} />
              ))}
            </Colunas>
          )}
        </div>
      )}
      {/* quem deixa de ser Staff no meio não perde a janela: ela diz por que não salva, e o texto continua lá para copiar */}
      {aberto && (
        <Formulario
          key={`${aberto.goal?.id ?? ''}${aberto.vez}`}
          goal={aberto.goal}
          para={aberto.para}
          jogadores={colunas.filter((nome) => daPlanilha.includes(nome) || mesmoJogador(nome, aberto.goal?.jogador ?? '')).map((nome) => ({ nome, indice: indiceDe(nome) }))}
          comTime={comTime}
          hoje={hoje}
          escrito={aberto.escrito ?? null}
          aoSalvar={(goal) => {
            depois.current = () => cartaoDe(goal)?.querySelector<HTMLElement>('.gl-acoes button') ?? null;
            setAberto(null);
            guardar(goal);
          }}
          aoErrar={aoErrar}
          aoFechar={() => setAberto(null)}
          aoPerder={(escrito) => guardarRascunho({ de: pessoa.id, goal: aberto.goal, escrito })}
        />
      )}
      <Janela
        aberta={apagando !== null}
        titulo={t(T.apagar)}
        confirmar={t(T.apagar)}
        perigo
        aoConfirmar={() => {
          if (apagando) {
            depois.current = perto(apagando, '.gl-acoes button:last-child');
            apagar(apagando);
          }
          setApagando(null);
        }}
        aoFechar={() => setApagando(null)}
      >
        {apagando && <q className="gl-citado">{apagando.texto}</q>}
        {t(T.apagarTexto)}
      </Janela>
      {vendo && <Visor anexo={vendo} aoFechar={() => setVendo(null)} />}
    </>
  );
}
