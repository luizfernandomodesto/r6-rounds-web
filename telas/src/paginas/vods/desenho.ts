/**
 * A imagem do card de um scrim, desenhada em <canvas>: a mesma que aparece na janela e que se copia. Sempre com a mesma largura e no
 * escuro, seja qual for a tela. Tudo o que entra nela é do próprio site ou "data:", e o navegador deixa ler o desenho de volta.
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
/** Os bans de um time. `troca` é o espaço entre os do 1º e os do 2º tempo, com a barrinha no meio. */
export const FAIXA = { ban: 42, entre: 5, troca: 21 };
export const LARGURA = 760;
/** O meio da coluna de cada time: logo, nome, placar e bans ficam um embaixo do outro. */
export const COLUNA = MARGEM + PAINEL + (FAIXA.ban * 6 + FAIXA.entre * 4 + FAIXA.troca) / 2;
export const LARGURA_DO_NOME = (COLUNA - 18) * 2;
const MEIO = LARGURA / 2;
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

function escreverLinhas(c: Tela, { linhas, fonte, altura }: Escrito, x: number, topo: number, cor: string): void {
  linhas.forEach((linha, i) => escrever(c, linha, x, topo + altura * (i + 0.5), fonte, cor));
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

const TRACO = { atk: TRACO_DO_ATAQUE, def: TRACO_DA_DEFESA } as const;
const numero = (n: number | null): string => (n === null ? '-' : String(n));

/** Resultado, total e, no lado de dentro, os rounds de cada lado: em cima, o lado em que o time começou (sem saber, o ataque). O adversário é o mesmo desenho, do outro lado. */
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
  time.bans.forEach(({ lado }, i) => {
    const meio = y + (i === 0 ? -16 : 16);
    tracar(c, TRACO[lado], x + sentido * 39, meio, 24, cores[`${lado}-t`], 2);
    escrever(c, numero(time[lado]), x + sentido * 64, meio, emLetra(700, 22, num), cores[`${lado}-t`]);
  });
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
function desenharFaixa(c: Tela, metades: readonly BansDoCard[], x: number, y: number, imagens: Imagens, estilo: Estilo): void {
  const { ban, entre, troca } = FAIXA;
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
  tracar(c, TRACO[lado], inicio + 8.5, y, 17, cores[`${lado}-t`], 2.2);
  escrever(c, texto, inicio + 23, y, fonteDoSelo(txt), cores[`${lado}-t`], 'left');
}

/** Desenha o card em `tela`, que fica do tamanho dele. */
export function desenharCard(tela: HTMLCanvasElement, { nos, eles }: Card, palavras: PalavrasDoCard, imagens: Imagens, estilo: Estilo): void {
  const c = tela.getContext('2d');
  if (!c) throw new Error('sem canvas');
  const { cores, txt, num } = estilo;
  const DELES = LARGURA - COLUNA;

  const nomes = [nos, eles].map((time) => caber(c, time.nome, LARGURA_DO_NOME, 2, 22, 700, txt)) as [Escrito, Escrito];
  const mapa = caber(c, palavras.mapa, 176, 2, 26, 750, num);
  const logos = 122;
  const topoDosNomes = logos + LOGO.altura / 2 + 10;
  // o selo embaixo do nome, na mesma altura nos dois times
  const selos = topoDosNomes + Math.max(...nomes.map((n) => n.linhas.length * n.altura)) + 8 + SELO / 2;
  const parciais = selos + (nos.comecou ? SELO / 2 + 42 : 32);
  const painel = parciais + 52;
  const faixas = painel + PAINEL + FAIXA.ban / 2;
  const altura = faixas + FAIXA.ban / 2 + PAINEL + MARGEM;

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
  if (nos.comecou) desenharSelo(c, nos.comecou, palavras.comecou[nos.comecou], COLUNA, selos, estilo);
  if (eles.comecou) desenharSelo(c, eles.comecou, palavras.comecou[eles.comecou], DELES, selos, estilo);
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
  escrever(c, palavras.bans, MEIO, faixas, emLetra(750, 20, num), cores.tinta);
  desenharFaixa(c, nos.bans, COLUNA, faixas, imagens, estilo);
  desenharFaixa(c, eles.bans, DELES, faixas, imagens, estilo);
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
    for (const medida of ['width', 'height']) documento.documentElement.setAttribute(medida, String(FAIXA.ban * ESCALA));
    imagem.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(documento))}`;
  } else imagem.src = endereco;
  await imagem.decode();
  return imagem;
}

/** O PNG do card. Espera as imagens e as letras; a que falhar ou demorar demais fica de fora, e o card sai assim mesmo. */
export async function gerarCard(card: Card, palavras: PalavrasDoCard, estilo: Estilo): Promise<Blob> {
  const times = [card.nos, card.eles];
  const dosBans = times.flatMap((t) => t.bans.flatMap(({ lado, bans }) => bans.map((b) => logoDoOperador(b, CONTRARIO[lado]))));
  const enderecos = [...new Set([...times.map((t) => t.logo), ...dosBans.filter((x) => x !== null)])];
  const [vieram] = await Promise.all([
    Promise.all(enderecos.map((e) => ateOTempo(abrirImagem(e)))),
    ...[estilo.txt, estilo.num].map((familia) => ateOTempo(document.fonts.load(emLetra(700, 20, familia)))),
  ]);
  const imagens = new Map(enderecos.flatMap((e, i) => (vieram[i] ? [[e, vieram[i]] as const] : [])));
  const tela = document.createElement('canvas');
  desenharCard(tela, card, palavras, imagens, estilo);
  const png = await new Promise<Blob | null>((pronto) => tela.toBlob(pronto, 'image/png'));
  if (!png) throw new Error('sem imagem');
  return png;
}
