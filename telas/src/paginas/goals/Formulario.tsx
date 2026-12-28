/** A janela de criar e editar um goal: para quem, se é privado, o lado, o texto, o prazo e o anexo. */
import { type ClipboardEvent, type DragEvent, type FormEvent, useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react';
import { type Goal, type LadoDoGoal, MAXIMO_DO_GOAL, mesmoJogador, type RespostaDoGoal } from '../../../../shared/goals';
import { ERROS } from '../../../../shared/mensagens';
import { AvatarDoJogador } from '../../componentes/Avatar';
import { Botao } from '../../componentes/Botao';
import { Caixinha } from '../../componentes/Caixinha';
import { classes } from '../../componentes/classes';
import { IconeAlerta, IconeAviso, IconeCadeado, IconeCalendario, IconeFechar } from '../../componentes/Icones';
import { Janela } from '../../componentes/Janela';
import { LogoDa100T } from '../../componentes/Marca';
import { Seg } from '../../componentes/Seg';
import { comoErro, type ErroDaApi, pedir, textoDoErro } from '../../nucleo/api';
import { lerDataDigitada, mostrarData } from '../../nucleo/datas';
import { useLingua, useT } from '../../nucleo/lingua';
import { useEu } from '../../nucleo/sessao';
import { useVoltarFecha } from '../../nucleo/useVoltarFecha';
import { comum } from '../../textos/comum';
import { filtros as F } from '../../textos/filtros';
import { goals as T } from '../../textos/goals';
import { CampoDoAnexo } from './CampoDoAnexo';
import { palavrasDoPrazo, privadoPara } from './Cartao';
import { nomeDePlayer, quantoFalta } from './contas';
import type { Escrito } from './rascunho';
import { useAnexo } from './useAnexo';

/** O time no formulário e no corpo dos pedidos (que não leva texto vazio). */
const NENHUM = '-';

/** Um jogador que pode receber um goal, com o lugar dele na planilha (é o que fixa a cor de quem não tem foto). */
export interface JogadorDaLista {
  nome: string;
  indice: number;
}

interface Props {
  /** null = um goal novo. */
  goal: Goal | null;
  /** Para quem, ao abrir pelo "+" de uma coluna; null = o time. */
  para: string | null;
  jogadores: readonly JogadorDaLista[];
  /** O bloco do time está à vista desta conta. */
  comTime: boolean;
  hoje: string;
  /** O que estava escrito quando a janela saiu da tela no meio. */
  escrito: Escrito | null;
  aoSalvar: (goal: Goal) => void;
  aoErrar: (erro: ErroDaApi) => void;
  aoFechar: () => void;
  /** A janela saiu da tela sem ninguém a fechar, com isto escrito. */
  aoPerder: (escrito: Escrito) => void;
}

const ErroDoCampo = ({ id, children }: { id?: string; children: string }) => (
  <span className="erro-do-campo" id={id} role="alert">
    <IconeAlerta />
    {children}
  </span>
);

/** Para quem: o time ou um jogador, com a foto. */
function ParaQuem({ jogadores, comTime, valor, aoMudar }: Pick<Props, 'jogadores' | 'comTime'> & { valor: string; aoMudar: (valor: string) => void }) {
  const t = useT();
  const nome = useId();
  const opcoes = [
    ...(comTime ? [{ valor: NENHUM, texto: t(T.time), imagem: <LogoDa100T /> }] : []),
    ...jogadores.map((j) => ({ valor: j.nome, texto: j.nome, imagem: <AvatarDoJogador nome={j.nome} indice={j.indice} /> })),
  ];
  return (
    <div className="campo">
      <span className="rot">{t(T.para)}</span>
      <div className="gl-para" role="radiogroup" aria-label={t(T.para)}>
        {opcoes.map((o) => (
          <label key={o.valor}>
            <input type="radio" name={nome} value={o.valor} checked={mesmoJogador(o.valor, valor)} onChange={() => aoMudar(o.valor)} />
            <span>
              {o.imagem}
              <b>{o.texto}</b>
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

/** A data escrita como no resto do site (mm/dd/yy) ou escolhida no calendário do aparelho. */
function CampoDoPrazo({ texto, iso, desligado, errado, descricao, aoMudar, aoSair }: { texto: string; iso: string; desligado: boolean; errado: boolean; descricao: string; aoMudar: (texto: string) => void; aoSair: () => void }) {
  const t = useT();
  const calendario = useRef<HTMLInputElement>(null);
  const abrir = () => {
    try {
      calendario.current?.showPicker();
    } catch {
      // navegador sem este atalho: o próprio toque no campo já abre o calendário
    }
  };
  return (
    <span className={classes('entrada gl-data', desligado && 'desligada')}>
      <input
        inputMode="numeric"
        aria-label={t(T.prazo)}
        aria-invalid={errado || undefined}
        aria-describedby={descricao}
        placeholder={t(F.formatoDaData)}
        disabled={desligado}
        value={texto}
        onChange={(e) => aoMudar(e.target.value)}
        onBlur={() => (iso ? aoMudar(mostrarData(iso)) : aoSair())}
      />
      {/* pelo teclado é um botão só; o toque cai no campo de data que está por cima, invisível: o celular abre o calendário dele sozinho */}
      <span className="gl-calendario">
        <button type="button" aria-label={t(T.abrirCalendario)} disabled={desligado} onClick={abrir}>
          <IconeCalendario />
        </button>
        <input type="date" ref={calendario} aria-hidden="true" tabIndex={-1} disabled={desligado} value={iso} onClick={abrir} onChange={(e) => aoMudar(mostrarData(e.target.value))} />
      </span>
    </span>
  );
}

export function Formulario({ goal, para, jogadores, comTime, hoje, escrito, aoSalvar, aoErrar, aoFechar, aoPerder }: Props) {
  const t = useT();
  const { pessoa, vendo } = useEu();
  const { lingua } = useLingua();
  const janela = useRef<HTMLDialogElement>(null);
  const primeiro = comTime ? NENHUM : (jogadores[0]?.nome ?? NENHUM);
  const comeco = { jogador: (goal ? goal.jogador : para) ?? primeiro, privado: goal?.privado ?? false, lado: goal?.lado ?? 'ambos', texto: goal?.texto ?? '', data: mostrarData(goal?.prazo ?? ''), semPrazo: goal !== null && goal.prazo === null };
  const [jogador, setJogador] = useState(escrito?.jogador ?? comeco.jogador);
  const [privado, setPrivado] = useState(escrito?.privado ?? comeco.privado);
  const [lado, setLado] = useState<LadoDoGoal>(escrito?.lado ?? comeco.lado);
  const [texto, setTexto] = useState(escrito?.texto ?? comeco.texto);
  const [data, setData] = useState(escrito?.data ?? comeco.data);
  const [semPrazo, setSemPrazo] = useState(escrito?.semPrazo ?? comeco.semPrazo);
  const arquivo = useAnexo(goal?.anexo ?? null, escrito?.arquivo);
  /** O goal que está sendo mudado; vira null se outra conta o apagou no meio: salvar passa a criar de novo. */
  const [id, setId] = useState(goal?.id ?? null);
  const [tentou, setTentou] = useState(false);
  /** Uma data que não existe é dita ao sair do campo, sem esperar o "Create". */
  const [saiuDaData, setSaiuDaData] = useState(false);
  /** "esperando" = o anexo ainda sobe, e dá para desistir; "gravando" = o goal foi mandado, e só resta esperar. */
  const [salvando, setSalvando] = useState<null | 'esperando' | 'gravando'>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [perguntando, setPerguntando] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [sobrou, setSobrou] = useState(false);
  const campoDoTexto = useRef<HTMLTextAreaElement>(null);
  /** O toque começou fora da janela (selecionar texto e soltar lá fora não conta). */
  const comecouFora = useRef(false);
  /** Cada "Create" ganha um número: quem desiste no meio do envio passa para o seguinte, e aquele não salva mais nada. */
  const vez = useRef(0);
  /** Alguém fechou (ou salvou): não há o que guardar quando a janela sair da tela. */
  const fechou = useRef(false);
  const ids = useId();

  const iso = lerDataDigitada(data) ?? '';
  const restam = MAXIMO_DO_GOAL - texto.length;
  const semTexto = texto.trim() === '';
  const semData = !semPrazo && iso === '';
  const dataErrada = semData && (tentou || (saiuDaData && data.trim() !== ''));
  const falta = !semPrazo && iso ? quantoFalta({ prazo: iso, progresso: 'novo' }, hoje) : null;
  const fase = arquivo.anexo.fase;
  const mudouAnexo = goal?.anexo ? fase !== 'guardado' : fase !== 'nenhum';
  // o jogador trocado sozinho não é trabalho perdido
  const mudou = texto !== comeco.texto || data !== comeco.data || mudouAnexo || (goal !== null && (!mesmoJogador(jogador, comeco.jogador) || privado !== comeco.privado || lado !== comeco.lado || semPrazo !== comeco.semPrazo));

  const doTime = jogador === NENHUM;
  // a caixinha em que ninguém tocou não vai: se outra pessoa mudou o "privado" enquanto a janela estava aberta, vale o que ela marcou
  const doPrivado = goal !== null && privado === goal.privado ? null : { privado: privado && !doTime ? 'sim' : 'nao' };
  /** O que está escrito agora, para quem lê depois de esperar. */
  const valores = { jogador, ...doPrivado, lado, texto: texto.trim(), prazo: semPrazo ? NENHUM : iso };
  const agora = useRef({ valores, incompleto: semTexto || semData, fase });
  useLayoutEffect(() => {
    agora.current = { valores, incompleto: semTexto || semData, fase };
  });

  useLayoutEffect(() => {
    const aberta = janela.current;
    if (!aberta) return;
    aberta.showModal();
    // no computador, já pronto para escrever, no fim do que já existe; no celular o teclado taparia a janela
    const campo = campoDoTexto.current;
    if (campo && window.matchMedia('(min-width: 900px)').matches) {
      campo.focus();
      campo.setSelectionRange(campo.value.length, campo.value.length);
    }
    // fechada antes de sair da página, ela devolve o foco a quem a abriu; a pergunta por cima fecha primeiro
    return () => {
      for (const d of [...aberta.querySelectorAll<HTMLDialogElement>('dialog[open]'), aberta]) d.close();
    };
  }, []);

  const fechar = () => {
    fechou.current = true;
    aoFechar();
  };

  /** Fechar pelo X, por Cancel, por Esc, pelo "voltar": com algo escrito, pergunta antes. */
  const querFechar = () => {
    if (salvando === 'gravando') return;
    vez.current += 1;
    setSalvando(null);
    if (mudou) setPerguntando(true);
    else fechar();
  };
  const ficar = useVoltarFecha(querFechar);
  const continuar = () => {
    setPerguntando(false);
    ficar();
  };

  const saiuDaTela = useEffectEvent(() => {
    if (mudou && !fechou.current) aoPerder({ jogador, privado, lado, texto, data, semPrazo, arquivo: arquivo.escolhido() });
  });
  useEffect(() => () => saiuDaTela(), []);

  // recarregar ou fechar a aba do navegador também perderia o texto: ele pergunta
  useEffect(() => {
    if (!mudou) return;
    const perguntar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', perguntar);
    return () => window.removeEventListener('beforeunload', perguntar);
  }, [mudou]);

  const mudarData = (nova: string) => {
    setData(nova);
    setSaiuDaData(false);
  };

  /** O que falta pode estar fora da vista (no celular a janela rola): vai até lá. */
  const irAoErro = () =>
    window.requestAnimationFrame(() => {
      const campo = janela.current?.querySelector<HTMLElement>('[aria-invalid="true"], .gl-falhou');
      campo?.scrollIntoView({ block: 'center' });
      campo?.focus({ preventScroll: true });
    });

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    setTentou(true);
    setErro(null);
    if (salvando) return;
    const minha = ++vez.current;
    setSalvando('esperando');
    // o que for mudado enquanto o anexo sobe também vale: tudo é lido, e conferido, depois dele. null = o envio falhou, e o campo diz o quê
    const anexo = semTexto || semData ? null : await arquivo.esperar();
    if (minha !== vez.current) return;
    const pronto = agora.current;
    if (anexo === null || pronto.incompleto) {
      setSalvando(null);
      irAoErro();
      return;
    }
    setSalvando('gravando');
    try {
      const corpo = { ...pronto.valores, anexo };
      const { goal: salvo } = await pedir<RespostaDoGoal>(id ? `/api/goals/${id}` : '/api/goals', { corpo });
      arquivo.largar();
      fechou.current = true;
      aoSalvar(salvo);
    } catch (e) {
      const falhou = comoErro(e);
      setSalvando(null);
      aoErrar(falhou);
      if (falhou.codigo === 'nao_existe' && id) {
        setId(null);
        if (pronto.fase === 'guardado') arquivo.tirar();
        setErro(t(T.sumiuNoMeio));
      } else setErro(textoDoErro(falhou, lingua));
    }
  };

  const receber = (arquivos: FileList | null | undefined) => {
    const [um, ...outros] = arquivos ?? [];
    if (!um || salvando === 'gravando') return;
    setSobrou(outros.length > 0);
    arquivo.escolher(um);
  };
  const temArquivo = (e: DragEvent) => e.dataTransfer.types.includes('Files');
  const aoArrastar = (e: DragEvent) => {
    if (!temArquivo(e)) return;
    e.preventDefault();
    setArrastando(true);
  };
  const aoSoltar = (e: DragEvent) => {
    if (!temArquivo(e)) return;
    e.preventDefault();
    setArrastando(false);
    receber(e.dataTransfer.files);
  };
  const aoColar = (e: ClipboardEvent) => {
    if (e.clipboardData.files.length === 0) return;
    e.preventDefault();
    receber(e.clipboardData.files);
  };

  return (
    <dialog
      ref={janela}
      className="janela gl-janela"
      aria-labelledby={`${ids}-titulo`}
      onCancel={(e) => {
        if (e.target !== janela.current) return;
        e.preventDefault();
        querFechar();
      }}
      onClose={(e) => {
        // o navegador fechou por conta própria (Esc duas vezes): com algo escrito, ela volta. A pergunta aberta fecha: ficaria por
        // baixo da janela, e o X não abriria outra
        if (e.target !== janela.current || janela.current.open) return;
        if (mudou) {
          janela.current.showModal();
          setPerguntando(false);
        } else fechar();
      }}
      onPointerDown={(e) => {
        comecouFora.current = e.target === janela.current;
      }}
      onClick={(e) => {
        // toque no fundo escuro; com algo escrito, não fecha
        if (e.target === janela.current && comecouFora.current && !mudou) querFechar();
      }}
      onDragOver={aoArrastar}
      onDragLeave={(e) => {
        if (!(e.relatedTarget instanceof Node) || !janela.current?.contains(e.relatedTarget)) setArrastando(false);
      }}
      onDrop={aoSoltar}
      onPaste={aoColar}
    >
      <form className="gl-form" noValidate onSubmit={(e) => void salvar(e)}>
        <div className="gl-form-alto">
          <h2 id={`${ids}-titulo`}>{t(id ? T.editar : T.novo)}</h2>
          <button type="button" aria-label={t(T.fechar)} onClick={querFechar}>
            <IconeFechar />
          </button>
        </div>
        <div className="gl-form-meio">
          <ParaQuem jogadores={jogadores} comTime={comTime} valor={jogador} aoMudar={setJogador} />
          {!doTime && <Caixinha marcada={privado} texto={t(...privadoPara(jogador, id && goal ? goal.criadorPlayer : nomeDePlayer(pessoa)))} imagem={<IconeCadeado />} aoMudar={() => setPrivado((p) => !p)} />}
          <div className="campo">
            <span className="rot">{t(T.lado)}</span>
            <Seg
              classe="lado-seg"
              rotulo={t(T.lado)}
              opcoes={[
                { valor: 'ambos', nome: t(T.ambos) },
                { valor: 'atk', nome: t(T.ataque) },
                { valor: 'def', nome: t(T.defesa) },
              ]}
              valor={lado}
              aoMudar={setLado}
            />
          </div>
          <div className={classes('campo', tentou && semTexto && 'campo-errado')}>
            <div className="gl-rotulo">
              <label htmlFor={`${ids}-texto`}>{t(T.texto)}</label>
              <small className={classes(restam <= 20 && 'gl-acaba')}>{t(T.faltam, { n: restam })}</small>
            </div>
            <span className="entrada">
              <textarea
                id={`${ids}-texto`}
                ref={campoDoTexto}
                rows={3}
                maxLength={MAXIMO_DO_GOAL}
                aria-invalid={(tentou && semTexto) || undefined}
                aria-describedby={`${ids}-texto-erro`}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
              />
            </span>
            {tentou && semTexto && <ErroDoCampo id={`${ids}-texto-erro`}>{t(T.faltaTexto)}</ErroDoCampo>}
          </div>
          <div className={classes('campo', dataErrada && 'campo-errado')}>
            <span className="rot">{t(T.prazo)}</span>
            <div className="gl-linha-do-prazo">
              <CampoDoPrazo texto={semPrazo ? '' : data} iso={semPrazo ? '' : iso} desligado={semPrazo} errado={dataErrada} descricao={`${ids}-prazo-erro`} aoMudar={mudarData} aoSair={() => setSaiuDaData(true)} />
              <Caixinha marcada={semPrazo} texto={t(T.semPrazo)} aoMudar={() => setSemPrazo((s) => !s)} />
              {falta && <span className={`gl-falta gl-${falta.quando}`}>{t(...palavrasDoPrazo(falta))}</span>}
            </div>
            {dataErrada && <ErroDoCampo id={`${ids}-prazo-erro`}>{t(data.trim() === '' ? T.faltaPrazo : F.dataErrada)}</ErroDoCampo>}
          </div>
          <CampoDoAnexo {...arquivo} arrastando={arrastando} sobrou={sobrou} aoEscolher={receber} />
        </div>
        <div className="gl-form-pe">
          {/* o administrador vendo como Player ou Staff: a janela é a deles, mas ali nada se grava */}
          {vendo && (
            <p className="aviso" role="status">
              <IconeAviso />
              <span>{ERROS.so_olhar[lingua]}</span>
            </p>
          )}
          {erro && (
            <p className="erro" role="alert">
              <IconeAlerta />
              <span>{erro}</span>
            </p>
          )}
          <Botao onClick={querFechar}>{t(comum.cancelar)}</Botao>
          <Botao type="submit" variante="primario" disabled={vendo || salvando !== null}>
            {arquivo.anexo.fase === 'enviando' && salvando === 'esperando' ? t(T.enviando, { n: Math.floor(arquivo.anexo.parte * 100) }) : t(salvando ? T.salvando : id ? T.salvar : T.criar)}
          </Botao>
        </div>
      </form>
      <Janela aberta={perguntando} titulo={t(T.descartar)} confirmar={t(T.descartarBotao)} fechar={t(T.continuar)} perigo aoConfirmar={fechar} aoFechar={continuar}>
        {t(T.descartarTexto)}
      </Janela>
    </dialog>
  );
}
