import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inventar } from '../ferramentas/inventar.ts';
import { chaveDoTitulo, OBRIGATORIAS } from '../shared/colunas';
import { CODIGOS_DE_ERRO, type Remessa, type RespostaChaveDeEnvio, TABELAS } from '../shared/contrato';
import { type Folha, Google, type Pedido } from './google';
import { type Aparelho, type Servidor, subir } from './servidor';

const HOJE = { mapas: '(Scrim) Homepage', rounds: 'Round Data', eventos: 'Kill Timings' };
const SENHA_DA_PLANILHA = 'a'.repeat(43);
const COLUNA_DO_VOD = 37;

/** A planilha como ela é: painéis em cima da tabela da Homepage, "Link" com o endereço por trás, linhas prontas sobrando. */
function planilha(r: Remessa, nomes = HOJE): Record<string, Folha> {
  const paineis: Folha = Array.from({ length: 49 }, (_, i) => (i % 3 ? ['', 'painel', `${i}%`] : []));
  const homepage: Folha = r.tabelas.mapas.linhas.map((linha, i) => [
    ...linha.map((v, j) => (i && j === COLUNA_DO_VOD ? { texto: 'Link', links: [v] } : v)),
    ...(i ? ['', '', 'apoio', 'sem titulo'] : []),
  ]);
  const sobra = Array.from({ length: 30 }, () => [...Array<string>(40).fill(''), 'FALSE', '', 'FALSE']);
  return {
    'Outra aba': [['segredo que não é do site']],
    [nomes.mapas]: [...paineis, ...homepage, ...sobra],
    [nomes.rounds]: [...r.tabelas.rounds.linhas, ...sobra.map(() => ['', ''])],
    [nomes.eventos]: r.tabelas.eventos.linhas,
  };
}
const semSobra = (l: string[]): string[] => l.slice(0, l.findLastIndex((v) => v !== '') + 1);
const enxuta = (r: Remessa): Remessa => ({
  formato: 1,
  tabelas: Object.fromEntries(TABELAS.map((t) => [t, { ...r.tabelas[t], linhas: r.tabelas[t].linhas.map(semSobra) }])) as unknown as Remessa['tabelas'],
});
const configurado = (abas: Record<string, Folha>): Google => {
  const g = new Google(abas);
  g.propriedades.set('site_endereco', 'https://site.exemplo');
  g.propriedades.set('site_senha', SENHA_DA_PLANILHA);
  return g;
};
const aceitar = (p: Pedido) =>
  p.caminho === '/api/envio/conferir'
    ? { codigo: 200, texto: '{"precisa":true,"situacao":"diferente"}' }
    : { codigo: 200, texto: '{"situacao":"gravada","linhas":{"mapas":40,"rounds":3210,"eventos":7654}}' };
const mandou = (g: Google): Remessa => JSON.parse(gunzipSync(g.pedidos.at(-1)!.corpo).toString()) as Remessa;

describe('o script da planilha, sozinho', () => {
  const inteira = inventar({ mapas: 12 });

  it('lê as três tabelas, e só elas, igualzinho à planilha', () => {
    const g = configurado(planilha(inteira));
    g.responder = aceitar;
    g.rodar('siteAtualizarAgora');
    expect(g.pedidos.map((p) => p.url)).toEqual(['https://site.exemplo/api/envio/conferir', 'https://site.exemplo/api/envio']);
    expect(mandou(g)).toEqual(enxuta(inteira));
    expect(g.avisos).toEqual(['Site: O site está com os dados de agora: 40 mapas, 3.210 rounds e 7.654 linhas de Kill Timings.']);
    const tudo = gunzipSync(g.pedidos[1]!.corpo).toString();
    for (const fora of ['painel', 'apoio', 'sem titulo', 'segredo']) expect(tudo).not.toContain(fora);
    // a senha não viaja nem aparece
    expect(JSON.stringify(g.pedidos.map((p) => p.cabecalhos)) + g.avisos.join()).not.toContain(SENHA_DA_PLANILHA);
  });

  it('acha as abas e os títulos pelos nomes antigos', () => {
    const velha = structuredClone(inteira);
    velha.tabelas.rounds.linhas[0] = velha.tabelas.rounds.linhas[0]!.map((t) => ({ Player: 'Nome', Date: 'Data' })[t] ?? t);
    const g = configurado(planilha(velha, { ...HOJE, rounds: 'Dados das Taticas' }));
    g.responder = aceitar;
    g.rodar('siteAtualizarAgora');
    expect(mandou(g)).toEqual(enxuta(velha));
  });

  it('entende os mesmos títulos que o site exige', () => {
    // se alguém mudar um nome aceito num lado só, este teste acusa
    const g = new Google({});
    const buscas = g.rodar<Record<string, { titulos: string[][] }>>('(() => SITE_.tabelas)');
    for (const t of TABELAS) {
      for (const nomes of buscas[t]!.titulos) {
        for (const nome of nomes) expect([t, nome, OBRIGATORIAS[t].some((c) => c.serve(nome))]).toEqual([t, nome, true]);
      }
    }
    for (const t of ['OPK OR \nOPD', ' MAP', 'Estratégia', 'W/L']) expect(g.rodar(`(() => siteTitulo_(${JSON.stringify(t)}))`)).toBe(chaveDoTitulo(t));
  });

  it('links: o endereço por trás, o primeiro de dois, a fórmula, e nunca o de uma planilha', () => {
    const abas = planilha(inteira);
    const tabela = abas[HOJE.mapas]!;
    const por = (linha: number, celula: Folha[number][number]) => (tabela[49 + linha]![COLUNA_DO_VOD] = celula);
    por(1, { texto: 'Part 1 / Part 2', links: ['https://video.exemplo/p1', 'https://video.exemplo/p2'] });
    por(2, { texto: 'Link', formula: '=HYPERLINK("https://video.exemplo/f"; "Link")' });
    por(3, { texto: 'Link', links: ['https://docs.google.com/spreadsheets/d/inventado/edit'] });
    por(4, 'Link');
    por(5, { texto: 'Link', links: ['http://video.exemplo/sem-cadeado'] });
    abas[HOJE.rounds]![1]![1] = 'ver https://docs.google.com/document/d/inventado';
    const g = configurado(abas);
    g.responder = aceitar;
    g.rodar('siteAtualizarAgora');
    const { mapas, rounds } = mandou(g).tabelas;
    expect([1, 2, 3, 4, 5].map((i) => mapas.linhas[i]![COLUNA_DO_VOD])).toEqual(['https://video.exemplo/p1', 'https://video.exemplo/f', '', 'Link', 'Link']);
    expect(rounds.linhas[1]![1]).toBe('');
    expect(gunzipSync(g.pedidos[1]!.corpo).toString()).not.toContain('docs.google');
  });

  it('linha em branco no meio mantém o número das outras', () => {
    const abas = planilha(inteira);
    abas[HOJE.rounds]!.splice(3, 0, ['', '', '']);
    const g = configurado(abas);
    g.responder = aceitar;
    g.rodar('siteAtualizarAgora');
    const { linhas } = mandou(g).tabelas.rounds;
    expect(linhas[3]).toEqual([]);
    expect(linhas[4]).toEqual(semSobra(inteira.tabelas.rounds.linhas[3]!));
  });

  it('nada mudou: só pergunta, não manda', () => {
    const g = configurado(planilha(inteira));
    g.responder = () => ({ codigo: 200, texto: '{"precisa":false,"situacao":"atual"}' });
    g.rodar('siteAtualizarAgora');
    expect(g.pedidos).toHaveLength(1);
    expect(g.avisos[0]).toContain('Nada mudou');
  });

  it('cada problema vira uma frase clara, sem código solto', () => {
    const casos: [string, (g: Google) => void, string][] = [
      ['senha', (g) => (g.responder = () => ({ codigo: 401, texto: '{"erro":"assinatura"}' })), 'não aceitou a senha'],
      ['coluna', (g) => (g.responder = () => ({ codigo: 422, texto: '{"erro":"coluna_faltando","tabela":"rounds","colunas":["Date"]}' })), 'Na aba "Round Data" não achei a coluna: Date'],
      ['menor', (g) => (g.responder = () => ({ codigo: 409, texto: '{"erro":"muito_menor"}' })), 'muito menos dados'],
      ['outra página', (g) => (g.responder = () => ({ codigo: 403, texto: '<html>' })), 'não parece ser o site (código 403)'],
      ['caiu', (g) => (g.responder = () => 'caiu'), 'Não consegui falar com o site'],
      ['novo', (g) => (g.responder = () => ({ codigo: 418, texto: '{"erro":"outro"}' })), 'não entendi (418)'],
      ['ocupada', (g) => (g.ocupada = true), 'já está falando com o site'],
    ];
    for (const [nome, preparar, frase] of casos) {
      const g = configurado(planilha(inteira));
      preparar(g);
      g.rodar('siteAtualizarAgora');
      expect([nome, g.avisos.at(-1)]).toEqual([nome, expect.stringContaining(frase) as string]);
    }
    const semAba = configurado({ Outra: [['a']] });
    semAba.rodar('siteAtualizarAgora');
    expect(semAba.avisos.at(-1)).toContain('Não achei a aba "(Scrim) Homepage"');
    const semTitulo = configurado({ ...planilha(inteira), [HOJE.rounds]: [['x', 'y']] });
    semTitulo.rodar('siteAtualizarAgora');
    expect(semTitulo.avisos.at(-1)).toContain('Não achei a linha dos títulos na aba "Round Data"');
    // todo erro que o envio pode receber tem frase própria
    const textos = new Google({}).rodar<Record<string, string>>('(() => SITE_TEXTOS_)');
    for (const c of ['assinatura', 'data_fora', 'repetida', 'velha', 'formato', 'vazia', 'muito_menor', 'grande_demais', 'interno', 'sem_configuracao', 'muitas_tentativas'] as const) {
      expect([c, CODIGOS_DE_ERRO[c] > 0, typeof textos[c]]).toEqual([c, true, 'string']);
    }
  });

  it('a aba Kill Timings pode não existir', () => {
    const abas = planilha(inteira);
    delete abas[HOJE.eventos];
    const g = configurado(abas);
    g.responder = aceitar;
    g.rodar('siteAtualizarAgora');
    expect(mandou(g).tabelas.eventos).toEqual({ primeiraLinha: 1, linhas: [] });
  });

  it('pergunta endereço e senha uma vez, confere o que foi digitado e guarda na conta da pessoa', () => {
    const g = new Google(planilha(inteira));
    g.responder = aceitar;
    g.digitar = ['site.exemplo', 'http://site.exemplo', ' https://Site.exemplo/entrar ', 'curta', ` ${SENHA_DA_PLANILHA}\n`];
    g.rodar('siteAtualizarAgora');
    expect(g.propriedades.get('site_endereco')).toBe('https://site.exemplo');
    expect(g.propriedades.get('site_senha')).toBe(SENHA_DA_PLANILHA);
    expect(g.pedidos).toHaveLength(2);
    const vezes = g.perguntas.length;
    g.rodar('siteAtualizarAgora');
    expect(g.perguntas).toHaveLength(vezes);

    const desistiu = new Google(planilha(inteira));
    desistiu.digitar = ['https://site.exemplo', null];
    desistiu.rodar('siteAtualizarAgora');
    expect([desistiu.propriedades.size, desistiu.pedidos.length]).toEqual([0, 0]);
  });

  it('liga, desliga, e o menu aponta para funções que existem', () => {
    const g = configurado(planilha(inteira));
    g.rodar('onOpen');
    expect(g.menu.map(([nome]) => nome)).toEqual(['Atualizar agora', 'Ligar/Desligar atualização automática', 'Endereço e senha do site...', 'Situação']);
    for (const [, funcao] of g.menu) expect(g.rodar(`(() => typeof ${funcao})`)).toBe('function');
    g.relogios = [{ funcao: 'deOutroScript', minutos: 5 }];
    g.rodar('siteLigarOuDesligar');
    expect(g.relogios).toEqual([{ funcao: 'deOutroScript', minutos: 5 }, { funcao: 'siteAutomatico', minutos: 10 }]);
    expect(g.rodar('(() => typeof siteAutomatico)')).toBe('function');
    g.rodar('siteSituacao');
    expect(g.avisos.at(-1)).toContain('ligada (a cada 10 minutos)');
    expect(g.avisos.at(-1)).not.toContain(SENHA_DA_PLANILHA);
    g.rodar('siteLigarOuDesligar');
    expect(g.relogios).toEqual([{ funcao: 'deOutroScript', minutos: 5 }]);
  });

  it('sozinho: engole falha solta, e na 3ª seguida deixa o Google avisar por e-mail', () => {
    const g = configurado(planilha(inteira));
    const passar = () => (g.agora += 10 * 60_000);
    g.responder = () => 'caiu';
    g.rodar('siteAutomatico');
    passar();
    g.rodar('siteAutomatico');
    passar();
    expect(() => g.rodar('siteAutomatico')).toThrow('falhou 3 vezes seguidas');
    passar();
    g.responder = aceitar;
    g.rodar('siteAutomatico');
    passar();
    g.responder = () => 'caiu';
    g.rodar('siteAutomatico'); // recomeça a contar
    // segurada não é defeito: nunca vira e-mail
    g.responder = () => ({ codigo: 200, texto: '{"precisa":false,"situacao":"segurada"}' });
    for (let i = 0; i < 5; i++) {
      passar();
      g.rodar('siteAutomatico');
    }
    expect(g.avisos).toEqual([]); // nada de janela quando ninguém está olhando
  });

  it('sozinho e com a planilha lenta, não gasta o tempo que o Google dá por dia', () => {
    const g = configurado(planilha(inteira));
    g.responder = aceitar;
    g.demora = 10_000; // cada leitura leva 10 s
    const inicio = g.agora;
    let ligado = 0;
    while (g.agora < inicio + 24 * 60 * 60_000) {
      const antes = g.agora;
      g.rodar('siteAutomatico');
      ligado += g.agora - antes;
      g.agora = antes + 10 * 60_000;
    }
    expect(ligado).toBeGreaterThan(20 * 60_000);
    expect(ligado).toBeLessThan(75 * 60_000);
  });

  it('o código não tem senha, endereço nem id, e pede só esta planilha', () => {
    const codigo = readFileSync(new URL('../google/site.gs', import.meta.url), 'utf8');
    expect(codigo).toContain('@OnlyCurrentDoc');
    expect(codigo).not.toMatch(/openBy|DriveApp|GmailApp|MailApp|setValue|setFormula|[A-Za-z0-9][\w-]{39,}/);
  });
});

describe('o script da planilha contra o servidor de verdade', () => {
  let s: Servidor;
  let chefe: Aparelho;
  beforeAll(async () => {
    s = await subir();
    chefe = await s.instalar();
  });
  afterAll(() => s.parar());

  it('o que o script assina o site aceita, e o que chega na tela é o que está na planilha', async () => {
    const inteira = inventar({ mapas: 30 });
    inteira.tabelas.rounds.linhas[2]![14] = 'Plano Pão de Açúcar "ação" 🍌';
    const { corpo } = await chefe.post<RespostaChaveDeEnvio>('/api/admin/dados/chave');
    const g = configurado(planilha(inteira));
    g.propriedades.set('site_senha', corpo.chave);
    g.responder = aceitar;
    g.rodar('siteAtualizarAgora');
    const repetir = async (p: Pedido) => {
      const r = await s.buscar(p.caminho, { method: 'POST', headers: p.cabecalhos, body: new Uint8Array(p.corpo) });
      return [r.status, (await r.json()) as unknown];
    };
    expect(await repetir(g.pedidos[0]!)).toEqual([200, { precisa: true, situacao: 'diferente' }]);
    expect(await repetir(g.pedidos[1]!)).toEqual([200, { situacao: 'gravada', linhas: { mapas: 30, rounds: 360, eventos: inteira.tabelas.eventos.linhas.length - 1 } }]);
    expect(await (await chefe.cru('GET', '/api/dados')).json()).toEqual(enxuta(inteira));
    // na segunda vez, a versão calculada pelo script bate com a do servidor
    g.rodar('siteAtualizarAgora');
    expect(await repetir(g.pedidos[2]!)).toEqual([200, { precisa: false, situacao: 'atual' }]);
  });
});
