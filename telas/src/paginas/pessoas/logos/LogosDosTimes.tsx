/**
 * As logos dos times: uma linha por time que está na planilha, mais os escritos à mão. O que se salva aqui vale na hora no site inteiro,
 * para todos (nucleo/logos.ts). Só administrador chega aqui, e o servidor confere de novo.
 */
import { useEffect, useRef, useState } from 'react';
import { chaveDoTime, MAXIMO_DO_NOME_DO_TIME, type ModoDaLogo, type RespostaTimeNovo, type RespostaTimes, type TimeNaLista } from '../../../../../shared/times';
import { Botao } from '../../../componentes/Botao';
import { Campo, Escolha } from '../../../componentes/Campo';
import { Caixinha } from '../../../componentes/Caixinha';
import { Carregando, Erro } from '../../../componentes/Estados';
import { IconeBusca, IconeMais } from '../../../componentes/Icones';
import { Janela } from '../../../componentes/Janela';
import { logoCompleta } from '../../../componentes/times';
import { comoErro, type ErroDaApi, pedir, textoDoErro } from '../../../nucleo/api';
import { useLingua, useT } from '../../../nucleo/lingua';
import { useLogos, useTeamDisplayName } from '../../../nucleo/logos';
import { usePedido } from '../../../nucleo/usePedido';
import { logos as T } from '../../../textos/logos';
import { ACEITOS, emBytes, ImagemRecusada, preparar } from './imagem';
import { type Escolhida, Previa } from './Previa';
import { type AcoesDoTime, ForaDaPlanilha, NOME_DO_MODO, type Recado, trazArquivo, UmTime } from './Quadros';

const ID = 'team-logos';
/** O botão no alto de People: leva até aqui e põe o foco no título. */
export function irAsLogos(): void {
  const titulo = document.getElementById(ID);
  titulo?.scrollIntoView();
  titulo?.focus({ preventScroll: true });
}

const rota = (chave: string, resto: string): string => `/api/admin/times/${encodeURIComponent(chave)}/${resto}`;

/** A última mudança de um time nesta visita: a imagem de antes (null = não tinha) e a que ficou. */
interface Mudanca {
  modo: ModoDaLogo;
  antes: string | null;
  agora: string | null;
}
type UltimoRecado = Exclude<Recado, { tipo: 'feito' }> | { tipo: 'feito'; mudanca: Mudanca } | { tipo: 'nome'; texto: string };

/** Os dois lados de um "Move Logo" em que os dois times têm nome exibido: a pessoa diz qual fica. */
interface Disputa {
  de: TimeNaLista;
  para: TimeNaLista;
  vai: string;
  fica: string;
}

const NENHUM: readonly TimeNaLista[] = [];
type Grupo = 'foraDaPlanilha' | 'semLogo' | 'comLogo';
const GRUPOS: readonly Grupo[] = ['foraDaPlanilha', 'semLogo', 'comLogo'];

export function LogosDosTimes({ aoMudar }: { aoMudar: () => void }) {
  const t = useT();
  const { lingua } = useLingua();
  const nomeDe = useTeamDisplayName();
  const { enviadas, nomes, prontas, falha: falhaDasLogos, recarregar: recarregarLogos } = useLogos();
  const pedidoDosTimes = usePedido<RespostaTimes>('/api/admin/times');
  // sem as logos ainda, todo time pareceria sem logo: a lista espera as duas respostas
  const resposta = prontas ? pedidoDosTimes.resposta : null;
  const erro = pedidoDosTimes.erro ?? (prontas ? null : falhaDasLogos);
  const { recarregar } = pedidoDosTimes;
  const [busca, setBusca] = useState('');
  /** Os renomeados durante esta busca: continuam nela, mesmo que o nome novo não tenha o que foi buscado. */
  const [renomeados, setRenomeados] = useState<ReadonlySet<string>>(new Set());
  const [ocupado, setOcupado] = useState(false);
  const [recados, setRecados] = useState<ReadonlyMap<string, UltimoRecado>>(new Map());
  const [falha, setFalha] = useState<ErroDaApi | null>(null);
  const [escolhida, setEscolhida] = useState<Escolhida | null>(null);
  const [apagar, setApagar] = useState<TimeNaLista | null>(null);
  const [novo, setNovo] = useState<string | null>(null);
  const [disputa, setDisputa] = useState<Disputa | null>(null);
  const [trocarNome, setTrocarNome] = useState(false);
  /** Em que parte da lista e com que nome cada time apareceu: quem acabou de ganhar a logo ou outro nome não foge do lugar enquanto a página está aberta. */
  const [lugares, setLugares] = useState<ReadonlyMap<string, { grupo: Grupo; nome: string }>>(new Map());
  /** Para onde vai o foco quando a tela voltar: o time recém-adicionado, ou o quadro em que se mexeu (ele fica desligado enquanto trabalha, e perde o foco). */
  const focar = useRef<{ chave: string; modo: ModoDaLogo; novo: boolean } | null>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const alvo = useRef<{ time: TimeNaLista; modo: ModoDaLogo } | null>(null);
  const lista = useRef<HTMLDivElement>(null);

  const times = resposta?.times ?? NENHUM;
  const grupoDe = (time: TimeNaLista): Grupo => (!time.nosDados && !time.adicionado ? 'foraDaPlanilha' : logoCompleta(time.nome, enviadas).generica ? 'semLogo' : 'comLogo');
  const novos = times.filter((x) => !lugares.has(x.chave));
  if (novos.length) setLugares(new Map([...lugares, ...novos.map((x) => [x.chave, { grupo: grupoDe(x), nome: nomeDe(x.nome) }] as const)]));
  // o time que entra ou sai da planilha muda de parte na hora; ganhar ou perder a logo, só na próxima visita
  const lugarDe = (time: TimeNaLista): Grupo => {
    const [agora, antes] = [grupoDe(time), lugares.get(time.chave)?.grupo];
    return agora === 'foraDaPlanilha' || antes === undefined || antes === 'foraDaPlanilha' ? agora : antes;
  };
  const semLogo = times.filter((x) => grupoDe(x) === 'semLogo').length;
  const procurado = chaveDoTime(busca);
  const escrito = busca.trim().toLowerCase();
  const ordem = (x: TimeNaLista): string => lugares.get(x.chave)?.nome ?? nomeDe(x.nome);
  // pelo nome que aparece, pelo da planilha ou por um apelido
  const achados = times
    .filter((x) => escrito === '' || renomeados.has(x.chave) || [x.nome, nomeDe(x.nome)].some((n) => n.toLowerCase().includes(escrito)) || x.chave === procurado)
    .sort((a, b) => ordem(a).localeCompare(ordem(b)));
  /** O nome dado a um time que, depois, apareceu na planilha em outro. */
  const repetido = (x: TimeNaLista): boolean => {
    const exibido = nomes.get(x.chave);
    return exibido !== undefined && times.some((y) => y.nosDados && y.chave !== x.chave && y.chave === chaveDoTime(exibido));
  };

  useEffect(() => {
    if (ocupado || escolhida || !focar.current) return;
    const { chave, modo, novo: chegou } = focar.current;
    const linha = [...(lista.current?.querySelectorAll<HTMLElement>('.lg-time') ?? [])].find((x) => x.dataset['time'] === chave);
    // (o recém-adicionado ainda pode não ter chegado na lista)
    if (!linha) return;
    focar.current = null;
    if (chegou) linha.scrollIntoView({ block: 'center' });
    else if (document.activeElement !== document.body) return;
    linha.querySelector<HTMLElement>(`.lg-quadro.${modo} .lg-caixa`)?.focus({ preventScroll: true });
  }, [ocupado, escolhida, times]);

  const dizer = (chave: string, recado: UltimoRecado | null) =>
    setRecados((antes) => {
      const depois = new Map(antes);
      if (recado) depois.set(chave, recado);
      else depois.delete(chave);
      return depois;
    });

  const buscar = (texto: string): void => {
    setBusca(texto);
    setRenomeados(new Set());
  };

  /** Faz os pedidos e só então mostra o que ficou: a lista e as logos do site vêm juntas do servidor. false = falhou. */
  const mandar = async (fazer: () => Promise<unknown>, aoFalhar: (e: ErroDaApi) => void): Promise<Awaited<ReturnType<typeof recarregarLogos>> | false> => {
    setOcupado(true);
    setFalha(null);
    try {
      await fazer();
      const ficaram = await recarregarLogos();
      aoMudar();
      return ficaram;
    } catch (e) {
      aoFalhar(comoErro(e));
      return false;
    } finally {
      recarregar();
      setOcupado(false);
    }
  };

  /** null = tirar. */
  const por = async (time: TimeNaLista, modo: ModoDaLogo, imagem: string | null): Promise<void> => {
    const antes = enviadas.get(time.chave)?.[modo] ?? null;
    const caminho = rota(time.chave, `logo/${modo}`);
    focar.current = { chave: time.chave, modo, novo: false };
    const ficaram = await mandar(
      () => (imagem === null ? pedir(`${caminho}/tirar`, { corpo: {} }) : pedir(caminho, { binario: emBytes(imagem) })),
      (e) => dizer(time.chave, { tipo: 'erro', texto: textoDoErro(e, lingua) }),
    );
    if (ficaram === false) return;
    dizer(time.chave, { tipo: 'feito', mudanca: { modo, antes, agora: ficaram?.get(time.chave)?.[modo] ?? null } });
  };

  const abrir = async (time: TimeNaLista, modo: ModoDaLogo, arquivos: FileList | null): Promise<void> => {
    const arquivo = arquivos?.[0];
    if (!arquivo) return;
    if (arquivos.length > 1) return dizer(time.chave, { tipo: 'erro', texto: t(T.umaPorVez) });
    setOcupado(true);
    focar.current = { chave: time.chave, modo, novo: false };
    dizer(time.chave, { tipo: 'abrindo', texto: t(T.abrindo) });
    try {
      setEscolhida({ time, modo, pronta: await preparar(arquivo) });
      dizer(time.chave, null);
    } catch (e) {
      dizer(time.chave, { tipo: 'erro', texto: t(T[`recusada_${e instanceof ImagemRecusada ? e.motivo : 'estragada'}`]) });
    }
    setOcupado(false);
  };

  const acoes: AcoesDoTime = {
    escolher: (time, modo) => {
      alvo.current = { time, modo };
      entrada.current?.click();
    },
    soltar: (time, modo, arquivos) => void abrir(time, modo, arquivos),
    remover: (time, modo) => void por(time, modo, null),
    desfazer: (time) => {
      const recado = recados.get(time.chave);
      if (recado?.tipo === 'feito') void por(time, recado.mudanca.modo, recado.mudanca.antes);
    },
    renomear: async (time, nome) => {
      let motivo: string | null = null;
      setRenomeados((antes) => new Set([...antes, time.chave]));
      const caminho = rota(time.chave, 'nome');
      const ficaram = await mandar(
        () => (nome === null ? pedir(`${caminho}/tirar`, { corpo: {} }) : pedir(caminho, { corpo: { nome } })),
        (e) => (motivo = textoDoErro(e, lingua)),
      );
      if (ficaram === false) return motivo;
      dizer(time.chave, { tipo: 'nome', texto: t(nome === null || nome === time.nome ? T.nomeRestaurado : T.nomeSalvo) });
      return null;
    },
  };
  const passar = (de: TimeNaLista, para: string, nome?: { nome: 'trocar'; fica: string } | { nome: 'manter' }) =>
    void mandar(() => pedir(rota(de.chave, 'passar'), { corpo: { para, ...nome } }), setFalha);
  const pedirParaPassar = (de: TimeNaLista, chave: string): void => {
    const para = times.find((x) => x.chave === chave);
    const [vai, fica] = [nomes.get(de.chave), nomes.get(chave)];
    if (!para || vai === undefined || fica === undefined || vai === fica) return passar(de, chave);
    setTrocarNome(false);
    setDisputa({ de, para, vai, fica });
  };

  const recadoDe = (time: TimeNaLista): Recado | undefined => {
    const recado = recados.get(time.chave);
    if (recado?.tipo === 'nome') return { tipo: 'feito', texto: recado.texto, desfaz: false };
    if (recado?.tipo !== 'feito') return recado;
    const { modo, antes, agora } = recado.mudanca;
    // outra pessoa já trocou de novo: desfazer apagaria o que ela fez
    const continua = (enviadas.get(time.chave)?.[modo] ?? null) === agora;
    return { tipo: 'feito', texto: t(agora === null ? T.removida : T.salva, { modo: t(NOME_DO_MODO[modo]) }), desfaz: continua && antes !== agora };
  };

  const adicionar = async (nome: string): Promise<void> => {
    let chave = '';
    const certo = await mandar(async () => {
      chave = (await pedir<RespostaTimeNovo>('/api/admin/times', { corpo: { nome } })).chave;
    }, setFalha);
    setNovo(null);
    if (certo === false) return;
    setBusca('');
    focar.current = { chave, modo: 'claro', novo: true };
  };

  const tentarDeNovo = (): void => {
    recarregar();
    if (!prontas) void recarregarLogos();
  };

  const nomeServe = novo !== null && chaveDoTime(novo) !== '' && novo.trim().length <= MAXIMO_DO_NOME_DO_TIME;
  const livresPara = (de: TimeNaLista): readonly TimeNaLista[] =>
    times.filter((x) => x.nosDados && !(enviadas.has(de.chave) && enviadas.has(x.chave))).sort((a, b) => nomeDe(a.nome).localeCompare(nomeDe(b.nome)));

  return (
    <section
      className="cartao lg"
      aria-labelledby={ID}
      // o arquivo solto fora de um quadro não pode abrir no lugar do site
      onDragOver={(e) => {
        if (trazArquivo(e)) e.preventDefault();
      }}
      onDrop={(e) => {
        if (trazArquivo(e)) e.preventDefault();
      }}
    >
      <div className="cab">
        <h2 id={ID} tabIndex={-1}>
          {t(T.titulo)}
        </h2>
        {resposta && <span className={semLogo ? 'lg-faltam' : 'lg-faltam nenhum'}>{semLogo ? t(T.semLogoConta, { n: semLogo }) : t(T.todosTem)}</span>}
      </div>
      <p className="nota sub">{t(T.explicacao)}</p>
      <div className="lg-barra">
        <span className="entrada adv-busca">
          <IconeBusca />
          <input type="search" placeholder={t(T.buscar)} aria-label={t(T.buscar)} value={busca} onChange={(e) => buscar(e.target.value)} />
        </span>
        <Botao disabled={ocupado || !resposta} onClick={() => setNovo(achados.length ? '' : busca.trim())}>
          <IconeMais />
          {t(T.adicionar)}
        </Botao>
      </div>
      {falha && <Erro erro={falha} />}
      {erro ? <Erro erro={erro} aoTentar={tentarDeNovo} /> : !resposta && <Carregando />}
      <input
        type="file"
        ref={entrada}
        hidden
        accept={ACEITOS}
        aria-label={t(T.por)}
        onChange={(e) => {
          if (alvo.current) void abrir(alvo.current.time, alvo.current.modo, e.target.files);
          // escolher o mesmo arquivo de novo também conta
          e.target.value = '';
        }}
      />
      <div ref={lista}>
        {resposta && achados.length === 0 && <p className="nota lg-nada">{t(T.nenhumAchado)}</p>}
        {GRUPOS.map((grupo) => {
          const daqui = achados.filter((x) => lugarDe(x) === grupo);
          if (daqui.length === 0) return null;
          // quem ganhou ou perdeu a logo agora continua no lugar, e o título diz isso
          const certos = daqui.filter((x) => grupoDe(x) === grupo).length;
          const mudaram = daqui.length - certos;
          return (
            <div key={grupo} className="lg-grupo">
              <h3>
                {certos > 0 && (
                  <>
                    {t(T[grupo])} <span className="pe-conta">{certos}</span>
                  </>
                )}
                {mudaram > 0 && (
                  <>
                    {t(grupo === 'semLogo' ? T.postasAgora : T.tiradasAgora)} <span className="pe-conta">{mudaram}</span>
                  </>
                )}
              </h3>
              <ul className="lg-lista">
                {daqui.map((time) => (
                  <UmTime key={time.chave} time={time} acoes={acoes} recado={recadoDe(time)} repetido={repetido(time)} ocupado={ocupado}>
                    {!time.nosDados && (
                      <ForaDaPlanilha time={time} ocupado={ocupado} aoApagar={() => setApagar(time)}>
                        {!time.adicionado && <PassarPara time={time} livres={livresPara(time)} soNome={!enviadas.has(time.chave)} ocupado={ocupado} aoPassar={(para) => pedirParaPassar(time, para)} />}
                      </ForaDaPlanilha>
                    )}
                  </UmTime>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <Previa
        escolhida={escolhida}
        salvando={ocupado}
        aoSalvar={({ time, modo }, imagem) => void por(time, modo, imagem).then(() => setEscolhida(null))}
        aoFechar={() => setEscolhida(null)}
      />
      <Janela aberta={novo !== null} titulo={t(T.adicionar)} confirmar={t(T.adicionar)} parada={!nomeServe || ocupado} aoConfirmar={() => void adicionar(novo ?? '')} aoFechar={() => setNovo(null)}>
        <p>{t(T.adicionarTexto)}</p>
        <form
          className="lg-novo"
          onSubmit={(e) => {
            e.preventDefault();
            if (nomeServe && !ocupado) void adicionar(novo);
          }}
        >
          <Campo rotulo={t(T.nome)} autoComplete="off" value={novo ?? ''} erro={novo?.trim() && !nomeServe ? t(T.nomeErrado, { n: MAXIMO_DO_NOME_DO_TIME }) : null} onChange={(e) => setNovo(e.target.value)} />
        </form>
      </Janela>
      <Janela
        aberta={apagar !== null}
        titulo={apagar ? t(T.apagarTitulo, { nome: nomeDe(apagar.nome) }) : ''}
        confirmar={t(T.apagar)}
        perigo
        aoConfirmar={() => {
          if (!apagar) return;
          setApagar(null);
          void mandar(() => pedir(rota(apagar.chave, 'apagar'), { corpo: {} }), setFalha);
        }}
        aoFechar={() => setApagar(null)}
      >
        <p>{t(T.apagarTexto)}</p>
      </Janela>
      <Janela
        aberta={disputa !== null}
        titulo={t(disputa && enviadas.has(disputa.de.chave) ? T.passar : T.passarNome)}
        confirmar={t(disputa && enviadas.has(disputa.de.chave) ? T.passar : T.passarNome)}
        aoConfirmar={() => {
          if (!disputa) return;
          setDisputa(null);
          passar(disputa.de, disputa.para.chave, trocarNome ? { nome: 'trocar', fica: disputa.fica } : { nome: 'manter' });
        }}
        aoFechar={() => setDisputa(null)}
      >
        {disputa && (
          <>
            <p>{t(T.doisNomes, { para: disputa.para.nome, vai: disputa.vai, fica: disputa.fica })}</p>
            <Caixinha marcada={trocarNome} texto={t(T.trocarPor, { vai: disputa.vai, fica: disputa.fica })} aoMudar={() => setTrocarNome((x) => !x)} />
          </>
        )}
      </Janela>
    </section>
  );
}

/** O time mudou de nome na planilha: para qual nome a logo vai. */
function PassarPara({ time, livres, soNome, ocupado, aoPassar }: { time: TimeNaLista; livres: readonly TimeNaLista[]; soNome: boolean; ocupado: boolean; aoPassar: (chave: string) => void }) {
  const t = useT();
  const nomeDe = useTeamDisplayName();
  const [para, setPara] = useState('');
  return (
    <>
      <Escolha
        rotulo={`${t(T.nomeNovo)}: ${nomeDe(time.nome)}`}
        valor={para}
        opcoes={[{ valor: '', nome: t(T.escolherTime) }, ...livres.map((x) => ({ valor: x.chave, nome: nomeDe(x.nome) }))]}
        aoMudar={setPara}
        desligada={ocupado || livres.length === 0}
      />
      <Botao variante="primario" disabled={ocupado || para === ''} onClick={() => aoPassar(para)}>
        {t(soNome ? T.passarNome : T.passar)}
      </Botao>
    </>
  );
}
