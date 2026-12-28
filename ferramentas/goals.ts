/**
 * Goals INVENTADOS para o site local: poucos, e um de cada jeito (o time e jogadores, os três lados, com e sem prazo, um vencido,
 * um feito, um privado, um com imagem e um com PDF). Os dois arquivos são feitos aqui, na hora.
 */
import { crc32, deflateSync } from 'node:zlib';
import type { LadoDoGoal, Progresso } from '../shared/goals.ts';

export interface GoalInventado {
  /** Um dos jogadores de inventar.ts; null = o time. */
  jogador: string | null;
  privado?: boolean;
  lado: LadoDoGoal;
  texto: string;
  /** Daqui a quantos dias vence (negativo = já venceu); null = sem prazo. */
  dias: number | null;
  progresso: Progresso;
  arquivo?: { nome: string; bytes: Buffer };
}

/** Uma planta que não existe: três salas, a linha de quem entra e o lugar do plant. */
function imagem(): Buffer {
  const largura = 960;
  const altura = 540;
  const FUNDO = [22, 28, 46];
  const PAREDE = [148, 160, 190];
  const CAMINHO = [240, 140, 50];
  const PLANT = [90, 200, 140];
  const SALAS = [[80, 70, 360, 400], [440, 70, 440, 180], [440, 290, 440, 180]] as const;
  const cor = (x: number, y: number): number[] => {
    if (Math.hypot(x - 720, y - 380) < 26) return PLANT;
    if ((x > 30 && x < 640 && Math.abs(y - 180) < 5) || (y > 175 && y < 385 && Math.abs(x - 640) < 5) || (x > 635 && x < 690 && Math.abs(y - 380) < 5)) return CAMINHO;
    // a parede de cada sala, com 8 px
    const parede = SALAS.some(([sx, sy, l, a]) => {
      const dentro = Math.min(x - sx, sx + l - x, y - sy, sy + a - y);
      return dentro >= 0 && dentro < 8;
    });
    return parede ? PAREDE : FUNDO;
  };
  const pontos = Buffer.alloc((largura * 3 + 1) * altura); // cada linha começa com um zero: "sem filtro"
  for (let y = 0; y < altura; y++) for (let x = 0; x < largura; x++) pontos.set(cor(x, y), y * (largura * 3 + 1) + 1 + x * 3);
  const parte = (nome: string, dados: Buffer): Buffer => {
    const dentro = Buffer.concat([Buffer.from(nome, 'latin1'), dados]);
    const fora = Buffer.alloc(8);
    fora.writeUInt32BE(dados.length, 0);
    fora.writeUInt32BE(crc32(dentro), 4);
    return Buffer.concat([fora.subarray(0, 4), dentro, fora.subarray(4)]);
  };
  const medidas = Buffer.alloc(13);
  medidas.writeUInt32BE(largura, 0);
  medidas.writeUInt32BE(altura, 4);
  medidas.set([8, 2], 8); // 8 bits por cor, RGB
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), parte('IHDR', medidas), parte('IDAT', deflateSync(pontos)), parte('IEND', Buffer.alloc(0))]);
}

/** Um PDF de uma página, com estas linhas. */
export function pdf(...linhas: string[]): Buffer {
  const pagina = `BT /F 22 Tf 28 TL 60 740 Td ${linhas.map((l) => `(${l.replace(/[\\()]/g, '\\$&')}) Tj T*`).join(' ')} ET`;
  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${pagina.length} >>\nstream\n${pagina}\nendstream`,
  ];
  let texto = '%PDF-1.4\n';
  const lugares = objetos.map((objeto, i) => {
    const lugar = texto.length;
    texto += `${i + 1} 0 obj\n${objeto}\nendobj\n`;
    return `${String(lugar).padStart(10, '0')} 00000 n \n`;
  });
  const tabela = texto.length;
  texto += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${lugares.join('')}trailer << /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${tabela}\n%%EOF\n`;
  return Buffer.from(texto, 'latin1');
}

/** Do mais velho para o mais novo, na ordem de criar. */
export const inventarGoals = (): GoalInventado[] => [
  { jogador: null, lado: 'def', texto: 'Call every rotation before the roamers move.', dias: null, progresso: 'andando' },
  { jogador: null, lado: 'atk', texto: 'Take map control before 1:30 left, following the plan in the image.', dias: 6, progresso: 'andando', arquivo: { nome: 'Bank attack plan.png', bytes: imagem() } },
  { jogador: null, lado: 'ambos', texto: 'Win 55% of the rounds in the next ten scrims.', dias: 20, progresso: 'novo' },
  { jogador: 'Pipoca', lado: 'atk', texto: 'Three new entry routes on Kafe.', dias: -3, progresso: 'andando' },
  { jogador: 'Pipoca', lado: 'def', texto: 'Hold the first minute without peeking.', dias: -8, progresso: 'feito' },
  { jogador: 'Trovao', lado: 'ambos', texto: 'Study the utility guide and test two lineups per map.', dias: 12, progresso: 'novo', arquivo: { nome: 'Utility guide.pdf', bytes: pdf('Utility guide', 'Two lineups per map, ten minutes a day.') } },
  { jogador: 'Cometa', privado: true, lado: 'ambos', texto: 'One on one with the coach every Monday.', dias: null, progresso: 'andando' },
  { jogador: 'Zebrinha', lado: 'def', texto: 'Review the last five lost rounds on Chalet.', dias: null, progresso: 'novo' },
];
