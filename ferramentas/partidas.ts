/**
 * Traz as partidas oficiais da fonte para o site. Roda no GitHub a cada 6 horas (.github/workflows/partidas.yml) e também à mão:
 *   npm run partidas -- --dry-run      coleta, confere e mostra o que mudaria, sem gravar
 *   npm run partidas                   grava
 * As variáveis estão no .env.example. O filtro (campeonatos e times) fica no site, e não aqui.
 * Sai com código diferente de 0 quando algo dá errado. O registro do GitHub é público: aqui só se escrevem contagens e códigos.
 */
import { parseArgs } from 'node:util';
import { Parada } from './partidas/falha.ts';
import { Fonte } from './partidas/fonte.ts';
import { type Resumo, rodar } from './partidas/rodada.ts';
import { abrirSite, type Site, SiteRecusou } from './partidas/site.ts';
import type { Partida } from '../shared/partidas.ts';

const AGENTE = 'r6-rounds-sync/1.0 (bot)';
const noGithub = Boolean(process.env.GITHUB_ACTIONS ?? process.env.CI);

class Configuracao extends Error {}

function variavel(nome: string): string {
  const valor = process.env[nome]?.trim();
  if (!valor) throw new Configuracao(`falta a variável ${nome} (ver .env.example)`);
  return valor;
}
/** Só a origem, e com https: a chave e os dados não andam abertos. Na própria máquina, http também serve. */
function enderecoDe(nome: string): string {
  const url = URL.parse(variavel(nome));
  const local = url !== null && ['localhost', '127.0.0.1'].includes(url.hostname);
  if (!url || !(url.protocol === 'https:' || (local && url.protocol === 'http:')) || url.pathname !== '/' || url.search || url.username) {
    throw new Configuracao(`a variável ${nome} tem que ser um endereço https, sem nada depois do domínio`);
  }
  return url.origin;
}
function inteiroDe(nome: string, padrao: number): number {
  const texto = process.env[nome]?.trim();
  if (!texto) return padrao;
  if (!/^\d{1,4}$/.test(texto)) throw new Configuracao(`a variável ${nome} tem que ser um número`);
  return Number(texto);
}

const dizer = (linha: string): void => console.log(`[${new Date().toISOString()}] ${linha}`);

async function principal(): Promise<number> {
  const { values } = parseArgs({ options: { 'dry-run': { type: 'boolean', default: false }, 'aceitar-queda': { type: 'boolean', default: false }, detalhes: { type: 'boolean', default: false } } });
  const ensaio = values['dry-run'];
  if (values.detalhes && noGithub) throw new Configuracao('--detalhes mostra nomes de times e jogadores, e o registro do GitHub é público: só funciona fora dele');

  const fonte = new Fonte({ endereco: enderecoDe('PARTIDAS_FONTE'), agente: process.env.PARTIDAS_AGENTE?.trim() || AGENTE, pausa: 2000, tentativas: Math.max(1, inteiroDe('PARTIDAS_TENTATIVAS', 5)), anotar: dizer });
  const site = abrirSite(enderecoDe('PARTIDAS_SITE'), variavel('PARTIDAS_CHAVE'));
  const aceitas = inteiroDe('PARTIDAS_INVALIDAS_ACEITAS', -1);
  const invalidasAceitas = aceitas < 0 ? null : aceitas;

  dizer(ensaio ? 'ensaio (--dry-run): nada vai ser gravado' : 'sincronização');
  const estado = await site.estado();
  dizer(`última sincronização que deu certo: ${estado.sucessoEm === null ? 'nenhuma' : new Date(estado.sucessoEm).toISOString()}; ${estado.partidas.length} partidas no site`);
  try {
    const resumo = await rodar(fonte, site, estado, { ensaio, aceitarQueda: values['aceitar-queda'], invalidasAceitas, anotar: dizer });
    mostrar(resumo, fonte);
    if (values.detalhes) detalhar(resumo);
    // a parcial gravou o que deu, mas não terminou; e no ensaio as páginas com defeito não param nada, só que a rodada de verdade pararia
    return resumo.queda || resumo.pararia ? 1 : 0;
  } catch (erro) {
    if (erro instanceof SiteRecusou && erro.codigo === 'estado_errado') {
      dizer('o administrador pausou a sincronização enquanto a rodada lia: nada foi gravado');
      return 0;
    }
    if (erro instanceof SiteRecusou && erro.codigo === 'velha') {
      dizer('o que coletar mudou no site enquanto a rodada lia: nada foi gravado, e a próxima já usa o novo');
      return 0;
    }
    mostrarCodigos(fonte);
    if (!ensaio) await avisarFalha(site, erro);
    throw erro;
  }
}

/** O site mostra ao administrador que a rodada falhou. Se nem isso passar, o aviso de atraso aparece sozinho horas depois. */
async function avisarFalha(site: Site, erro: unknown): Promise<void> {
  if (erro instanceof SiteRecusou && erro.codigo === 'sem_site') return;
  const [codigo, http] = erro instanceof Parada ? ([erro.codigo, erro.http] as const) : ([erro instanceof SiteRecusou && erro.codigo === 'muito_menor' ? 'encolheu' : 'interno', null] as const);
  await site.falha(codigo, http).catch(() => dizer('não consegui avisar o site da falha'));
}

const mostrarCodigos = (fonte: Fonte): void => dizer(`respostas da fonte: ${[...fonte.codigos].map(([codigo, n]) => `${codigo} × ${n}`).join(', ') || 'nenhuma'}`);

function mostrar(r: Resumo, fonte: Fonte): void {
  if (r.situacao === 'pausada') return dizer('a sincronização está pausada pelo administrador: nada foi lido nem gravado');
  if (r.situacao === 'sem_filtro') return dizer('nenhum campeonato nem time escolhido no site: nada foi lido nem gravado');
  mostrarCodigos(fonte);
  dizer(`novos: ${r.novas.length} | atualizados: ${r.atualizadas.length} | inalterados: ${r.inalteradas + r.puladas} (${r.puladas} sem abrir a página) | inválidos: ${r.invalidas}`);
  if (r.pararia) dizer('são páginas com defeito demais: a rodada de verdade pararia aqui, sem gravar nada');
  if (r.protegidas) dizer(`releituras com falta ou com "#N/A", em que o que o site já tem não se perde: ${r.protegidas}`);
  if (r.logos) dizer(`logos: ${r.logos.novas} novas | ${r.logos.iguais} iguais | ${r.logos.falharam} que não deram (o time aparece com as iniciais)`);
  if (r.faltam) dizer(`ficaram para a próxima rodada: ${r.faltam}`);
  if (r.sumidas) dizer(`partidas guardadas que a fonte não tem mais (continuam no site): ${r.sumidas}`);
  if (r.semPartida.length) dizer(`nomes do filtro que não acharam nada: ${r.semPartida.length} (quais são está no site)`);
  for (const [aviso, n] of Object.entries(r.avisos)) dizer(`aviso ${aviso}: ${n}`);
  if (r.queda) dizer(`a fonte parou no meio (${r.queda.message})`);
  dizer(r.situacao === 'ensaio' ? 'ensaio terminado: nada foi gravado' : r.situacao === 'parcial' ? 'sincronização PARCIAL: só o que já tinha sido lido foi gravado' : 'sincronização gravada');
}

/** Só na própria máquina. */
function detalhar({ novas, atualizadas }: Resumo): void {
  const linha = (p: Partida) => ({
    dia: p.dia, campeonato: p.campeonato, fase: p.fase ?? '', jogo: `${p.time1} ${p.placar1 ?? '?'}-${p.placar2 ?? '?'} ${p.time2}`, mapas: p.mapas.map((m) => `${m.nome} ${m.placar1 ?? '?'}-${m.placar2 ?? '?'}`).join(', '),
    veto: p.veto.length, times: p.numeros.length, jogadores: p.jogadores.length,
  });
  for (const [nome, lista] of [['novos', novas], ['atualizados', atualizadas]] as const) {
    if (!lista.length) continue;
    console.log(nome);
    console.table(lista.map(linha));
  }
}

try {
  process.exitCode = await principal();
} catch (erro) {
  // a mensagem de um erro que não é daqui pode trazer um endereço: dele só vai o tipo e o lugar no código
  if (erro instanceof Parada || erro instanceof SiteRecusou || erro instanceof Configuracao) console.error(`ERRO: ${erro.message}`);
  else console.error(`ERRO inesperado: ${erro instanceof Error ? `${erro.name}\n${(erro.stack ?? '').split('\n').filter((l) => /^\s+at .*ferramentas/.test(l)).join('\n')}` : 'desconhecido'}`);
  process.exitCode = 1;
}
