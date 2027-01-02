/**
 * A imagem do card de um scrim, desenhada em <canvas>: a mesma que aparece na janela e que se copia. Sempre no escuro, com os bans
 * dos dois times lado a lado ou, no celular, um time embaixo do outro. Tudo o que entra nela é do próprio site ou "data:", e o navegador deixa ler o desenho de volta.
 */
import { TRACO_DA_DEFESA, TRACO_DO_ATAQUE } from '../../componentes/Icones';
import { iniciais } from '../../componentes/iniciais';
import { TRACOS_DOS_SINAIS } from '../../componentes/Operador';
import { logoDoOperador } from '../../componentes/operadores';
import type { Lado } from '../../../../shared/painel/src/index.ts';
import { type BansDoCard, type Card, CONTRARIO, type TimeDoCard } from './card';

/** O que está escrito no card, já na língua da pessoa. */
export interface PalavrasDoCard {
  data: string;
  mapa: string;
  bans: string;
  /** O selo do lado em que o time começou. */
  comecou: Readonly<Record<Lado, string>>;
  letras: Readonly<Record<'W' | 'L' | 'T', string>>;
}

const CORES = ['card', 'suave', 'linha', 'tinta', 'tinta-2', 'tinta-3', 'atk-t', 'atk-s', 'def-t', 'def-s', 'bom-t', 'bom-s', 'ruim', 'ruim-t', 'ruim-s', 'neutro-s'] as const;
export interface Estilo {
  cores: Readonly<Record<(typeof CORES)[number], string>>;
  /** As famílias de letra: a do texto e a dos números. */
  txt: string;
  num: string;
}

/** Os tokens do site como valem em `elemento` (que é `.sempre-escuro`). */
export function estiloDe(elemento: Element): Estilo {
  const tokens = getComputedStyle(elemento);
  const ler = (nome: string) => tokens.getPropertyValue(`--${nome}`).trim();
  return { cores: Object.fromEntries(CORES.map((c) => [c, ler(c)])) as Estilo['cores'], txt: ler('txt'), num: ler('num') };
}

/** Pontos da imagem para cada um do desenho. */
export const ESCALA = 2;
const MARGEM = 24;
const LOGO = { largura: 80, altura: 60 };
const PAINEL = 16;
/** `troca` é o espaço entre os bans do 1º e os do 2º tempo, com a barrinha no meio. */
interface Faixa {
  ban: number;
  entre: number;
  troca: number;
}
const larguraDaFaixa = ({ ban, entre, troca }: Faixa): number => ban * 6 + entre * 4 + troca;

function medidas(largura: number, faixa: Faixa, coluna: number) {
  return { largura, faixa, coluna, doNome: (coluna - 18) * 2 };
}
const LADO_A_LADO: Faixa = { ban: 42, entre: 5, troca: 21 };
/** `coluna` = o meio da coluna de cada time: logo, nome e placar ficam um embaixo do outro (e, lado a lado, os bans também). */
export const MEDIDAS = {
  ladoALado: medidas(760, LADO_A_LADO, MARGEM + PAINEL + larguraDaFaixa(LADO_A_LADO) / 2),
  empilhado: medidas(560, { ban: 64, entre: 10, troca: 40 }, 116),
} as const;
const SELO = 28;

/** As imagens que vieram, pelo endereço. A que não veio não está aqui, e o desenho põe letras no lugar. */
export type Imagens = ReadonlyMap<string, CanvasImageSource & { width: number; height: number }>;

type Tela = CanvasRenderingContext2D;

const emLetra = (peso: number, tamanho: number, familia: string) => `${peso} ${tamanho}px ${familia}`;

/** Escreve com o meio das maiúsculas em `y`. */
function escrever(c: Tela, texto: string, x: number, y: number, fonte: string, cor: string, lado: CanvasTextAlign = 'center'): void {
  c.font = fonte;
  c.fillStyle = cor;
  c.textAlign = lado;
  c.fillText(texto, x, y + c.measureText('H').actualBoundingBoxAscent / 2);
}

function caixa(c: Tela, x: number, y: number, largura: number, altura: number, canto: number): void {
  c.beginPath();
  c.moveTo(x + canto, y);
  c.arcTo(x + largura, y, x + largura, y + altura, canto);
  c.arcTo(x + largura, y + altura, x, y + altura, canto);
  c.arcTo(x, y + altura, x, y, canto);
  c.arcTo(x, y, x + largura, y, canto);
  c.closePath();
}

/** Um traço dos ícones do site (quadro de 24), com o meio em `x`, `y`. */
function tracar(c: Tela, traco: string, x: number, y: number, tamanho: number, cor: string, grossura: number): void {
  c.save();
  c.translate(x - tamanho / 2, y - tamanho / 2);
  c.scale(tamanho / 24, tamanho / 24);
  c.strokeStyle = cor;
  c.lineWidth = grossura;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.stroke(new Path2D(traco));
  c.restore();
}

/** A imagem inteira dentro do quadro, sem esticar. */
function encaixar(c: Tela, imagem: CanvasImageSource & { width: number; height: number }, x: number, y: number, largura: number, altura: number): void {
  const escala = Math.min(largura / imagem.width, altura / imagem.height);
  const [l, a] = [imagem.width * escala, imagem.height * escala];
  c.drawImage(imagem, x - l / 2, y - a / 2, l, a);
}

/** O texto em linhas que cabem na largura; null = uma palavra sozinha não cabe. Com `partir`, ela é cortada em duas linhas. */
function quebrar(c: Tela, texto: string, largura: number, partir: boolean): string[] | null {
  const cabe = (x: string) => c.measureText(x).width <= largura;
  const linhas: string[] = [];
  let atual = '';
  for (const palavra of texto.split(/\s+/).filter(Boolean)) {
    const junto = atual ? `${atual} ${palavra}` : palavra;
    if (cabe(junto)) {
      atual = junto;
      continue;
    }
    if (atual) linhas.push(atual);
    atual = palavra;
    if (cabe(palavra)) continue;
    if (!partir) return null;
    atual = '';
    for (const letra of palavra) {
      if (atual && !cabe(atual + letra)) {
        linhas.push(atual);
        atual = '';
      }
      atual += letra;
    }
  }
  return atual ? [...linhas, atual] : linhas;
}

interface Escrito {
  linhas: string[];
  fonte: string;
  altura: number;
}

/** O nome inteiro, na maior letra em que ele cabe: nome de time nunca é cortado (DESIGN.md). */
function caber(c: Tela, texto: string, largura: number, maximoDeLinhas: number, maior: number, peso: number, familia: string): Escrito {
  for (let tamanho = maior; ; tamanho--) {
    const pequena = tamanho < 16;
    c.font = emLetra(peso, tamanho, familia);
    const linhas = quebrar(c, texto, largura, pequena);
    // a menor letra leva quantas linhas precisar
    if (linhas && (linhas.length <= maximoDeLinhas + Number(pequena) || tamanho <= 12)) return { linhas, fonte: c.font, altura: Math.round(tamanho * 1.2) };
  }
}

function escreverLinhas(c: Tela, { linhas, fonte, altura }: Escrito, x: number, topo: number, cor: string, lado?: CanvasTextAlign): void {
  linhas.forEach((linha, i) => escrever(c, linha, x, topo + altura * (i + 0.5), fonte, cor, lado));
}

function desenharLogo(c: Tela, time: TimeDoCard, x: number, y: number, imagens: Imagens, { cores, num }: Estilo): void {
  const imagem = imagens.get(time.logo);
  if (imagem) return encaixar(c, imagem, x, y, LOGO.largura, LOGO.altura);
  c.beginPath();
  c.arc(x, y, LOGO.altura / 2, 0, Math.PI * 2);
  c.fillStyle = cores['neutro-s'];
  c.fill();
  escrever(c, iniciais(time.nome), x, y, emLetra(750, 24, num), cores.tinta);
}

const numero = (n: number | null): string => (n === null ? '-' : String(n));

/** Resultado, total e, no lado de dentro, o ataque em cima da defesa. O adversário é o mesmo desenho, do outro lado. */
function desenharPlacarDoTime(c: Tela, time: TimeDoCard, x: number, sentido: 1 | -1, y: number, letras: PalavrasDoCard['letras'], { cores, num, txt }: Estilo): void {
  const { resultado } = time;
  if (resultado) {
    const [fundo, letra] = { W: [cores['bom-s'], cores['bom-t']], L: [cores['ruim-s'], cores['ruim-t']], T: [cores['neutro-s'], cores['tinta-2']] }[resultado] as [string, string];
    caixa(c, x - sentido * 56 - 18, y - 18, 36, 36, 11);
    c.fillStyle = fundo;
    c.fill();
    escrever(c, letras[resultado], x - sentido * 56, y, emLetra(800, 20, txt), letra);
  }
  escrever(c, numero(time.total), x - sentido * 8, y, emLetra(750, 36, num), cores.tinta);
  for (const [metade, traco, cor, dy] of [
    [time.atk, TRACO_DO_ATAQUE, cores['atk-t'], -16],
    [time.def, TRACO_DA_DEFESA, cores['def-t'], 16],
  ] as const) {
    tracar(c, traco, x + sentido * 39, y + dy, 24, cor, 2);
    escrever(c, numero(metade), x + sentido * 64, y + dy, emLetra(700, 22, num), cor);
  }
}

/** Um ban, com o meio em `x`, `y`. `lado` é o do operador. */
function desenharBan(c: Tela, ban: string, lado: Lado, x: number, y: number, tamanho: number, imagens: Imagens, { cores, txt }: Estilo): void {
  const sinal = TRACOS_DOS_SINAIS[ban];
  if (sinal) return tracar(c, sinal, x, y, tamanho * 0.78, cores.ruim, 3);
  const imagem = imagens.get(logoDoOperador(ban, lado) ?? '');
  if (imagem) return encaixar(c, imagem, x, y, tamanho, tamanho);
  const quadro = tamanho * 0.8;
  caixa(c, x - quadro / 2, y - quadro / 2, quadro, quadro, 9);
  c.fillStyle = cores[`${lado}-s`];
  c.fill();
  escrever(c, ban.slice(0, 2).toUpperCase(), x, y, emLetra(800, Math.round(tamanho * 0.36), txt), cores[`${lado}-t`]);
}

/** A barrinha da troca de lado. */
function desenharTroca(c: Tela, x: number, y: number, altura: number, { cores }: Estilo): void {
  caixa(c, x - 1, y - altura / 2, 2, altura, 1);
  c.fillStyle = cores['tinta-3'];
  c.fill();
}

/** Os bans de um time numa linha só, com o meio em `x`. A metade sem ban nenhum não deixa buraco. */
function desenharFaixa(c: Tela, metades: readonly BansDoCard[], x: number, y: number, { ban, entre, troca }: Faixa, imagens: Imagens, estilo: Estilo): void {
  const comBans = metades.filter((m) => m.bans.length > 0);
  if (!comBans.length) return escrever(c, '-', x, y, emLetra(700, 22, estilo.txt), estilo.cores['tinta-3']);
  const larguraDe = (m: BansDoCard) => m.bans.length * (ban + entre) - entre;
  let inicio = x - (comBans.reduce((soma, m) => soma + larguraDe(m), 0) + troca * (comBans.length - 1)) / 2;
  comBans.forEach((metade, i) => {
    if (i > 0) {
      desenharTroca(c, inicio + troca / 2, y, ban * 0.72, estilo);
      inicio += troca;
    }
    metade.bans.forEach((b, n) => desenharBan(c, b, CONTRARIO[metade.lado], inicio + n * (ban + entre) + ban / 2, y, ban, imagens, estilo));
    inicio += larguraDe(metade);
  });
}

const fonteDoSelo = (txt: string) => emLetra(700, 15, txt);
function larguraDoSelo(c: Tela, texto: string, { txt }: Estilo): number {
  c.font = fonteDoSelo(txt);
  return 10 + 17 + 6 + c.measureText(texto).width + 12;
}

/** O lado em que o time começou, com o ícone e a cor dele. */
function desenharSelo(c: Tela, lado: Lado, texto: string, x: number, y: number, estilo: Estilo): void {
  const { cores, txt } = estilo;
  const largura = larguraDoSelo(c, texto, estilo);
  caixa(c, x - largura / 2, y - SELO / 2, largura, SELO, SELO / 2);
  c.fillStyle = cores[`${lado}-s`];
  c.fill();
  const inicio = x - largura / 2 + 10;
  tracar(c, lado === 'atk' ? TRACO_DO_ATAQUE : TRACO_DA_DEFESA, inicio + 8.5, y, 17, cores[`${lado}-t`], 2.2);
  escrever(c, texto, inicio + 23, y, fonteDoSelo(txt), cores[`${lado}-t`], 'left');
}

/** Desenha o card em `tela`, que fica do tamanho dele. */
export function desenharCard(tela: HTMLCanvasElement, { nos, eles }: Card, palavras: PalavrasDoCard, imagens: Imagens, estilo: Estilo, empilhado: boolean): void {
  const c = tela.getContext('2d');
  if (!c) throw new Error('sem canvas');
  const { cores, txt, num } = estilo;
  const { largura: LARGURA, faixa, coluna: COLUNA, doNome } = MEDIDAS[empilhado ? 'empilhado' : 'ladoALado'];
  const DELES = LARGURA - COLUNA;
  const MEIO = LARGURA / 2;

  const nomes = [nos, eles].map((time) => caber(c, time.nome, doNome, 2, 22, 700, txt)) as [Escrito, Escrito];
  const mapa = caber(c, palavras.mapa, 176, 2, 26, 750, num);
  const logos = 122;
  const topoDosNomes = logos + LOGO.altura / 2 + 10;
  const parciais = topoDosNomes + Math.max(...nomes.map((n) => n.linhas.length * n.altura)) + 54;
  const painel = parciais + 52;
  // lado a lado: o selo em cima da faixa de cada time. Empilhado: o nome, o selo e a faixa de um, e embaixo os do outro
  const temSelo = nos.comecou !== null;
  const DENTRO = LARGURA - (MARGEM + PAINEL) * 2;
  let pe: number;
  const blocos: { time: TimeDoCard; nome: Escrito; topo: number; alto: number; faixa: number }[] = [];
  const faixas = painel + PAINEL + (temSelo ? SELO + 12 : 0) + faixa.ban / 2;
  if (empilhado) {
    pe = painel + 50;
    for (const time of [nos, eles]) {
      const doSelo = time.comecou ? larguraDoSelo(c, palavras.comecou[time.comecou], estilo) + 14 : 0;
      const nome = caber(c, time.nome, DENTRO - doSelo, 2, 20, 700, txt);
      const alto = Math.max(SELO, nome.linhas.length * nome.altura);
      blocos.push({ time, nome, topo: pe, alto, faixa: pe + alto + 12 + faixa.ban / 2 });
      pe += alto + 12 + faixa.ban + 30;
    }
    pe -= 30;
  } else pe = faixas + faixa.ban / 2;
  const altura = pe + PAINEL + MARGEM;

  // mudar o tamanho apaga o desenho e volta tudo ao começo: daqui para baixo é que se desenha
  tela.width = LARGURA * ESCALA;
  tela.height = altura * ESCALA;
  c.scale(ESCALA, ESCALA);
  c.imageSmoothingQuality = 'high';
  c.fillStyle = cores.card;
  c.fillRect(0, 0, LARGURA, altura);

  // a data
  const daData = emLetra(600, 20, txt);
  c.font = daData;
  const pilula = c.measureText(palavras.data).width + 40;
  caixa(c, MEIO - pilula / 2, MARGEM, pilula, 42, 21);
  c.fillStyle = cores.suave;
  c.fill();
  escrever(c, palavras.data, MEIO, MARGEM + 21, daData, cores.tinta);

  // o confronto: o placar no meio, com a seta do lado de quem ganhou
  desenharLogo(c, nos, COLUNA, logos, imagens, estilo);
  desenharLogo(c, eles, DELES, logos, imagens, estilo);
  escreverLinhas(c, nomes[0], COLUNA, topoDosNomes, cores.tinta);
  escreverLinhas(c, nomes[1], DELES, topoDosNomes, cores.tinta);
  const placar = emLetra(800, 48, num);
  escrever(c, ':', MEIO, logos, placar, cores['tinta-3']);
  escrever(c, numero(nos.total), MEIO - 14, logos, placar, nos.resultado === 'L' ? cores['tinta-2'] : cores.tinta, 'right');
  escrever(c, numero(eles.total), MEIO + 14, logos, placar, eles.resultado === 'L' ? cores['tinta-2'] : cores.tinta, 'left');
  if (nos.resultado === 'W' || eles.resultado === 'W') {
    const [vencedor, sentido] = nos.resultado === 'W' ? [nos, -1] : [eles, 1];
    c.font = placar;
    const x = MEIO + sentido * (14 + c.measureText(numero(vencedor.total)).width + 14);
    c.beginPath();
    c.moveTo(x + sentido * 9, logos);
    c.lineTo(x, logos - 8);
    c.lineTo(x, logos + 8);
    c.closePath();
    c.fillStyle = cores['tinta-3'];
    c.fill();
  }

  // o mapa e as parciais
  desenharPlacarDoTime(c, nos, COLUNA, 1, parciais, palavras.letras, estilo);
  desenharPlacarDoTime(c, eles, DELES, -1, parciais, palavras.letras, estilo);
  escreverLinhas(c, mapa, MEIO, parciais - (mapa.linhas.length * mapa.altura) / 2, cores.tinta);

  // os bans, num quadro à parte
  caixa(c, MARGEM, painel, LARGURA - MARGEM * 2, altura - MARGEM - painel, 16);
  c.fillStyle = cores.suave;
  c.fill();
  const titulo = emLetra(750, 20, num);
  if (!empilhado) {
    escrever(c, palavras.bans, MEIO, faixas, titulo, cores.tinta);
    for (const [time, x] of [[nos, COLUNA], [eles, DELES]] as const) {
      if (time.comecou) desenharSelo(c, time.comecou, palavras.comecou[time.comecou], x, painel + PAINEL + SELO / 2, estilo);
      desenharFaixa(c, time.bans, x, faixas, faixa, imagens, estilo);
    }
    return;
  }
  escrever(c, palavras.bans, MEIO, painel + 27, titulo, cores.tinta);
  const beirada = MARGEM + PAINEL;
  blocos.forEach(({ time, nome, topo, alto, faixa: y }, i) => {
    if (i > 0) {
      c.fillStyle = cores.linha;
      c.fillRect(beirada, topo - 16, DENTRO, 1);
    }
    escreverLinhas(c, nome, beirada, topo + (alto - nome.linhas.length * nome.altura) / 2, cores.tinta, 'left');
    if (time.comecou) {
      const texto = palavras.comecou[time.comecou];
      desenharSelo(c, time.comecou, texto, LARGURA - beirada - larguraDoSelo(c, texto, estilo) / 2, topo + alto / 2, estilo);
    }
    desenharFaixa(c, time.bans, MEIO, y, faixa, imagens, estilo);
  });
}

/** Quanto uma imagem ou letra que não chega pode segurar o card. */
const ESPERA = 6000;
const ateOTempo = <T>(pedido: Promise<T>): Promise<T | null> => Promise.race([pedido.catch(() => null), new Promise<null>((desistir) => setTimeout(desistir, ESPERA, null))]);

async function abrirImagem(endereco: string): Promise<HTMLImageElement> {
  const imagem = new Image();
  if (endereco.endsWith('.svg')) {
    // as logos dos operadores não têm tamanho escrito, e sem ele há navegador que não as desenha no canvas
    const resposta = await fetch(endereco);
    const documento = new DOMParser().parseFromString(await resposta.text(), 'image/svg+xml');
    for (const medida of ['width', 'height']) documento.documentElement.setAttribute(medida, String(MEDIDAS.empilhado.faixa.ban * ESCALA));
    imagem.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(documento))}`;
  } else imagem.src = endereco;
  await imagem.decode();
  return imagem;
}

/** O PNG do card. Espera as imagens e as letras; a que falhar ou demorar demais fica de fora, e o card sai assim mesmo. */
export async function gerarCard(card: Card, palavras: PalavrasDoCard, estilo: Estilo, empilhado: boolean): Promise<Blob> {
  const times = [card.nos, card.eles];
  const dosBans = times.flatMap((t) => t.bans.flatMap(({ lado, bans }) => bans.map((b) => logoDoOperador(b, CONTRARIO[lado]))));
  const enderecos = [...new Set([...times.map((t) => t.logo), ...dosBans.filter((x) => x !== null)])];
  const [vieram] = await Promise.all([
    Promise.all(enderecos.map((e) => ateOTempo(abrirImagem(e)))),
    ...[estilo.txt, estilo.num].map((familia) => ateOTempo(document.fonts.load(emLetra(700, 20, familia)))),
  ]);
  const imagens = new Map(enderecos.flatMap((e, i) => (vieram[i] ? [[e, vieram[i]] as const] : [])));
  const tela = document.createElement('canvas');
  desenharCard(tela, card, palavras, imagens, estilo, empilhado);
  const png = await new Promise<Blob | null>((pronto) => tela.toBlob(pronto, 'image/png'));
  if (!png) throw new Error('sem imagem');
  return png;
}
