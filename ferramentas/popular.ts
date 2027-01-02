/**
 * Enche o banco LOCAL com gente e dados inventados, pela mesma porta que todo mundo usa.
 *   node ferramentas/popular.ts [endereço]      (o servidor já tem que estar rodando; "npm run dev" faz tudo sozinho)
 */
import { existsSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import type { RespostaDoAnexo, RespostaDoGoal } from '../shared/goals.ts';
import { inventarAgenda } from './agenda.ts';
import { assinar } from './assinar.ts';
import { type GoalInventado, inventarGoals } from './goals.ts';
import { inventar } from './inventar.ts';
import { inventarStats } from './inventar-stats.ts';
import { trazerPartidas } from './trazer-partidas.ts';

const SITE = process.argv[2] ?? 'http://127.0.0.1:8787';
if (!['127.0.0.1', 'localhost'].includes(new URL(SITE).hostname)) {
  console.error('Isto é só para o servidor da sua máquina: as senhas são públicas.');
  process.exit(1);
}
const SENHA = 'girafa azul 42 nuvens';
const PESSOAS: { login: string; nome: string; papel?: 'staff'; acoes: string[] }[] = [
  { login: 'ana', nome: 'Ana Inventada', acoes: ['aceitar'] },
  { login: 'vice', nome: 'Vitor Inventado', papel: 'staff', acoes: ['aceitar', 'admin'] },
  { login: 'espera', nome: 'Eva Esperando', acoes: [] },
  { login: 'espera2', nome: 'Enzo Esperando', papel: 'staff', acoes: [] },
  { login: 'bloqueada', nome: 'Bia Bloqueada', acoes: ['aceitar', 'bloquear'] },
  { login: 'recusado', nome: 'Rui Recusado', acoes: ['recusar'] },
];

const variavel = (nome: string): string => {
  const texto = existsSync('.dev.vars') ? readFileSync('.dev.vars', 'utf8') : '';
  return new RegExp(`^${nome}=["']?(.*?)["']?$`, 'm').exec(texto)?.[1] ?? '';
};

let cookie = '';
/** O corpo vai em JSON; um pedaço de arquivo vai como está. */
async function pedir<T>(caminho: string, corpo?: object | Buffer): Promise<T> {
  const tipo = Buffer.isBuffer(corpo) ? 'application/octet-stream' : 'application/json';
  const r = await fetch(SITE + caminho, {
    method: corpo ? 'POST' : 'GET',
    // um endereço só destas contas: o limite de cadastros por hora de quem testa depois fica inteiro
    headers: { Origin: SITE, 'CF-Connecting-IP': '203.0.113.9', ...(corpo && { 'Content-Type': tipo }), ...(cookie && { Cookie: cookie }) },
    ...(corpo && { body: Buffer.isBuffer(corpo) ? new Uint8Array(corpo) : JSON.stringify(corpo) }),
  });
  const vieram = r.headers.getSetCookie().map((c) => c.split(';')[0]!);
  if (vieram.length) cookie = vieram.join('; ');
  const texto = await r.text();
  if (!r.ok) throw new Error(`${caminho}: ${r.status} ${texto}`);
  return (texto ? JSON.parse(texto) : {}) as T;
}

/** Faz o papel do script da planilha. */
async function enviar(chave: string, caminho: string, corpo: Buffer): Promise<void> {
  const r = await fetch(SITE + caminho, { method: 'POST', headers: assinar(chave, caminho, corpo), body: new Uint8Array(corpo) });
  if (!r.ok) throw new Error(`${caminho}: ${r.status} ${await r.text()}`);
}

/** Como a tela faz: primeiro o arquivo, depois o goal com ele. */
async function criarGoal({ jogador, lado, texto, dias, progresso, arquivo }: GoalInventado): Promise<void> {
  let anexo = '-';
  if (arquivo) {
    const { id, pedaco } = await pedir<RespostaDoAnexo>('/api/goals/anexos', { nome: arquivo.nome, tamanho: String(arquivo.bytes.length) });
    for (let n = 0; n * pedaco < arquivo.bytes.length; n++) await pedir(`/api/goals/anexos/${id}/pedacos/${n}`, arquivo.bytes.subarray(n * pedaco, (n + 1) * pedaco));
    anexo = id;
  }
  const prazo = dias === null ? '-' : new Date(Date.now() + dias * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const { goal } = await pedir<RespostaDoGoal>('/api/goals', { jogador: jogador ?? '-', privado: 'nao', lado, texto, prazo, anexo });
  if (progresso !== 'novo') await pedir(`/api/goals/${goal.id}/progresso`, { progresso });
}

const { instalado, configurado } = await pedir<{ instalado: boolean; configurado: boolean }>('/api/situacao');
if (!configurado) throw new Error('falta preencher o .dev.vars');
if (instalado) {
  console.log('O banco local já tem gente: não mexi em nada.');
} else {
  // o código vem do ".dev.vars"; quem sobe o servidor com outro código (os testes do navegador) passa pela variável de ambiente
  await pedir('/api/instalar', { codigo: process.env.CODIGO_INSTALACAO || variavel('CODIGO_INSTALACAO'), nome: 'Dona Chefe', login: 'chefe', senha: SENHA });
  for (const { login, nome, papel = 'player' } of PESSOAS) await pedir('/api/cadastro', { nome, login, papel, senha: SENHA });
  const { usuarios } = await pedir<{ usuarios: { id: string; login: string }[] }>('/api/admin/usuarios');
  for (const { login, acoes } of PESSOAS) {
    const { id } = usuarios.find((u) => u.login === login)!;
    for (const acao of acoes) await pedir(`/api/admin/usuarios/${id}/${acao}`, {});
  }
  const { chave } = await pedir<{ chave: string }>('/api/admin/dados/chave', {});
  // os treinos inventados terminam hoje, para os filtros "últimos 7 e 30 dias" terem o que mostrar
  const inicio = new Date(Date.now() - 29 * 2 * 24 * 60 * 60 * 1000);
  await enviar(chave, '/api/envio', gzipSync(JSON.stringify(inventar({ mapas: 90, folga: 2, estranhezas: true, inicio }))));
  await enviar(chave, '/api/envio/agenda', Buffer.from(JSON.stringify(inventarAgenda())));
  for (const goal of inventarGoals()) await criarGoal(goal);
  await trazerPartidas(SITE, pedir);
  const dosStats = await pedir<{ chave: string }>('/api/admin/stats/chave', {});
  await enviar(dosStats.chave, '/api/envio/stats', gzipSync(JSON.stringify(inventarStats())));
  console.log('Banco local pronto, com gente, treinos (90 mapas), goals, agenda, partidas oficiais e stats inventados.');
}
console.log(`
  Senha de todos: ${SENHA}
  chefe      administradora
  vice       administrador
  ana        aceita
  espera     esperando (e espera2)
  bloqueada  bloqueada
  recusado   recusado
`);
