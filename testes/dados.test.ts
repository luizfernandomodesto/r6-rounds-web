import { gzipSync } from 'node:zlib';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { assinar, versaoDe } from '../ferramentas/assinar.ts';
import { inventar } from '../ferramentas/inventar.ts';
import type { Remessa, RespostaAdminDados, RespostaDaConferencia, RespostaDoEnvio, RespostaEu, RespostaSituacaoDosDados } from '../shared/contrato';
import { type Aparelho, DIA, HORA, MINUTO, type Planilha, type Servidor, subir } from './servidor';

let s: Servidor;
let chefe: Aparelho;
let leitora: Aparelho & { id: string };
let planilha: Planilha;
const inteira = inventar({ mapas: 40 });
const copia = (): Remessa => structuredClone(inteira);
const cortar = (r: Remessa, quanto: number): Remessa => {
  for (const t of Object.values(r.tabelas)) t.linhas.length = Math.ceil(t.linhas.length * quanto);
  return r;
};
const painel = async () => (await chefe.get<RespostaAdminDados>('/api/admin/dados')).corpo;

describe('envio da planilha', () => {
  beforeEach(async () => {
    s = await subir();
    chefe = await s.instalar();
    leitora = await s.pessoa(chefe, 'leitora');
    planilha = await s.planilha(chefe);
    return () => s.parar();
  });

  it('entra inteiro e sai igual para quem está aceito', async () => {
    expect((await leitora.get('/api/dados')).corpo).toEqual({ erro: 'sem_dados' });
    const r = await planilha.mandar<RespostaDoEnvio>(inteira);
    expect([r.status, r.corpo]).toEqual([200, { situacao: 'gravada', linhas: { mapas: 40, rounds: 480, eventos: inteira.tabelas.eventos.linhas.length - 1 } }]);

    const cru = await leitora.cru('GET', '/api/dados', undefined, { 'Accept-Encoding': 'gzip' });
    expect(cru.status).toBe(200);
    const versao = versaoDe(JSON.stringify(inteira));
    expect(cru.headers.get('ETag')).toBe(`"${versao}"`);
    expect(cru.headers.get('Cache-Control')).toBe('no-store, no-transform');
    expect(cru.headers.get('Content-Type')).toBe('application/json; charset=utf-8');
    expect(await cru.json()).toEqual(inteira);

    // quem já tem a versão recebe só um "nada mudou"
    const denovo = await leitora.cru('GET', '/api/dados', undefined, { 'If-None-Match': `W/"${versao}"` });
    expect([denovo.status, await denovo.text()]).toEqual([304, '']);
    expect((await leitora.cru('GET', '/api/dados', undefined, { 'If-None-Match': '"outra"' })).status).toBe(200);

    expect((await leitora.get<RespostaSituacaoDosDados>('/api/dados/situacao')).corpo).toMatchObject({ versao });
    expect((await painel()).atual).toMatchObject({ versao, avisos: [], linhas: { mapas: 40, rounds: 480 } });
    expect((await painel()).chave.existe).toBe(true);
  });

  it('quem não está aceito não recebe dado nenhum', async () => {
    await planilha.mandar(inteira);
    const espera = s.aparelho('192.0.2.110');
    await espera.post('/api/cadastro', { papel: 'player', nome: 'Quem Espera', login: 'espera', senha: 'girafa azul 42 nuvens' });
    await espera.post('/api/entrar', { login: 'espera', senha: 'girafa azul 42 nuvens' });
    for (const a of [espera, s.aparelho()]) {
      for (const caminho of ['/api/dados', '/api/dados/situacao']) {
        const r = await a.cru('GET', caminho);
        expect([r.status, await r.text(), r.headers.get('ETag')]).toEqual([401, '{"erro":"sem_sessao"}', null]);
      }
    }
    await chefe.post(`/api/admin/usuarios/${leitora.id}/bloquear`);
    const versao = versaoDe(JSON.stringify(inteira));
    // nem com a versão certa na mão
    expect((await leitora.cru('GET', '/api/dados', undefined, { 'If-None-Match': `"${versao}"` })).status).toBe(401);
  });

  it('assinatura errada, repetida, velha ou mexida no caminho não entra', async () => {
    const corpo = gzipSync(JSON.stringify(inteira));
    const recusado = async (r: Promise<{ status: number; corpo: { erro?: string } }>) => {
      const { status, corpo } = await r;
      return `${status} ${corpo.erro}`;
    };
    const certa = planilha.chave;
    planilha.chave = 'x'.repeat(43);
    expect(await recusado(planilha.mandar(inteira))).toBe('401 assinatura');
    planilha.chave = certa;
    // outro corpo, outra hora, outro número ou outro caminho com a mesma assinatura
    const agora = await s.agora();
    const cabecalhos = assinar(certa, '/api/envio', corpo, { hora: agora, numero: 'numero-unico-0001' });
    expect(await recusado(planilha.assinado('/api/envio', gzipSync('{}'), {}, cabecalhos))).toBe('401 assinatura');
    expect(await recusado(planilha.assinado('/api/envio', corpo, {}, { ...cabecalhos, 'X-Site-Hora': String(agora + 1) }))).toBe('401 assinatura');
    expect(await recusado(planilha.assinado('/api/envio', corpo, {}, { ...cabecalhos, 'X-Site-Numero': 'numero-unico-0002' }))).toBe('401 assinatura');
    expect(await recusado(planilha.assinado('/api/envio/conferir', corpo.subarray(0, 100), {}, cabecalhos))).toBe('401 assinatura');
    for (const falta of ['X-Site-Hora', 'X-Site-Numero', 'X-Site-Assinatura']) {
      expect(await recusado(planilha.assinado('/api/envio', corpo, {}, { ...cabecalhos, [falta]: '' }))).toBe('401 assinatura');
    }
    expect(await recusado(planilha.mandar(corpo, { hora: agora - 11 * MINUTO }))).toBe('401 data_fora');
    expect(await recusado(planilha.mandar(corpo, { hora: agora + 11 * MINUTO }))).toBe('401 data_fora');
    expect((await painel()).atual).toBeNull();

    // o mesmo envio duas vezes, ao mesmo tempo e depois
    const duas = await Promise.all([1, 2].map(() => planilha.assinado('/api/envio', corpo, {}, cabecalhos)));
    expect(duas.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await recusado(planilha.assinado('/api/envio', corpo, {}, cabecalhos))).toBe('409 repetida');
    await s.andar(15 * MINUTO); // depois que a hora venceu, a hora barra
    expect(await recusado(planilha.assinado('/api/envio', corpo, {}, cabecalhos))).toBe('401 data_fora');
  });

  it('gerar outra senha da planilha desliga a anterior, e a senha não fica no banco', async () => {
    const nova = await s.planilha(chefe);
    expect((await planilha.mandar(inteira)).corpo.erro).toBe('assinatura');
    expect((await nova.mandar(inteira)).status).toBe(200);
    expect(JSON.stringify(await s.sql('SELECT * FROM ajustes'))).not.toContain(nova.chave);
    expect(JSON.stringify(await painel())).not.toContain(nova.chave);
  });

  it('a planilha pergunta antes de mandar', async () => {
    const outra = copia();
    outra.tabelas.rounds.linhas[1]![0] = 'Time Novo';
    const conferir = async (r: Remessa) => (await planilha.conferir<RespostaDaConferencia>(r)).corpo;
    expect(await conferir(inteira)).toEqual({ precisa: true, situacao: 'diferente' });
    await planilha.mandar(inteira);
    const antes = (await leitora.get<RespostaSituacaoDosDados>('/api/dados/situacao')).corpo;
    await s.andar(HORA);
    expect(await conferir(inteira)).toEqual({ precisa: false, situacao: 'atual' });
    const depois = (await leitora.get<RespostaSituacaoDosDados>('/api/dados/situacao')).corpo;
    expect(depois.recebidaEm).toBe(antes.recebidaEm);
    expect(depois.conferidaEm! - antes.conferidaEm!).toBeGreaterThanOrEqual(HORA);
    expect(await conferir(outra)).toEqual({ precisa: true, situacao: 'diferente' });
    expect((await planilha.mandar(inteira)).corpo.situacao).toBe('sem_mudanca');
    expect((await painel()).anteriores).toEqual([]);
  });

  it('formato torto é recusado e o que estava no ar continua', async () => {
    await planilha.mandar(inteira);
    const versao = versaoDe(JSON.stringify(inteira));
    const tortas: [string, unknown, string][] = [
      ['não é objeto', [], 'formato'],
      ['formato do futuro', { ...inteira, formato: 2 }, 'formato'],
      ['chave a mais', { ...inteira, extra: 1 }, 'formato'],
      ['sem uma tabela', { formato: 1, tabelas: { mapas: inteira.tabelas.mapas, rounds: inteira.tabelas.rounds } }, 'formato'],
    ];
    const com = (mudar: (r: Remessa) => void): Remessa => {
      const r = copia();
      mudar(r);
      return r;
    };
    const celula = (valor: unknown) => com((r) => ((r.tabelas.rounds.linhas[5] as unknown[])[3] = valor));
    tortas.push(
      ['número no lugar de texto', celula(7), 'formato'],
      ['nulo', celula(null), 'formato'],
      ['objeto', celula({ a: 1 }), 'formato'],
      ['texto enorme', celula('x'.repeat(5001)), 'formato'],
      ['linha mais larga que os títulos', com((r) => r.tabelas.eventos.linhas[3]!.push('a', 'b')), 'formato'],
      ['primeira linha torta', com((r) => (r.tabelas.mapas.primeiraLinha = 0)), 'formato'],
      ['sem a coluna Date', com((r) => (r.tabelas.rounds.linhas[0]![16] = 'Outra')), 'coluna_faltando'],
      ['sem as colunas de kills', com((r) => (r.tabelas.rounds.linhas[0] = r.tabelas.rounds.linhas[0]!.map((t) => t.replace('Kills', 'K')))), 'coluna_faltando'],
      ['só os títulos', com((r) => (r.tabelas.rounds.linhas.length = 1)), 'vazia'],
    );
    for (const [nome, corpo, erro] of tortas) {
      const r = await planilha.mandar(corpo as object);
      expect([nome, r.status, r.corpo.erro]).toEqual([nome, 422, erro]);
    }
    for (const [nome, corpo] of [['não é gzip', Buffer.from('oi')], ['não é JSON', gzipSync('{"formato":')], ['não é UTF-8', gzipSync(Buffer.from([0xff, 0xfe, 0x22]))]] as const) {
      const r = await planilha.mandar(corpo);
      expect([nome, r.status, r.corpo.erro]).toEqual([nome, 422, 'formato']);
    }
    expect(((await planilha.mandar(tortas[10]![1] as object)).corpo)).toEqual({ erro: 'coluna_faltando', tabela: 'rounds', colunas: ['Date'] });
    expect((await painel()).ultimaRecusa).toMatchObject({ codigo: 'coluna_faltando', tabela: 'rounds', colunas: ['Date'] });

    // grande demais: comprimido, e o que parece pequeno mas abre enorme
    expect((await planilha.mandar(Buffer.alloc(3 * 1024 * 1024 + 1))).status).toBe(413);
    expect((await planilha.mandar(gzipSync(Buffer.alloc(40 * 1024 * 1024)))).status).toBe(413);

    expect((await leitora.cru('GET', '/api/dados')).headers.get('ETag')).toBe(`"${versao}"`);
    await planilha.conferir(inteira); // voltou ao normal: o aviso some
    expect((await painel()).ultimaRecusa).toBeNull();
  });

  it('avisa sobre o que está estranho mas não atrapalha', async () => {
    const r = copia();
    r.tabelas.rounds.linhas[3]![0] = '#REF!';
    r.tabelas.rounds.linhas[4]![2] = 'javascript:alert(1)';
    r.tabelas.mapas.linhas[0]![37] = 'Outro nome';
    r.tabelas.eventos = { primeiraLinha: 1, linhas: [] };
    expect((await planilha.mandar(r)).status).toBe(200);
    expect((await painel()).atual!.avisos).toEqual([
      { codigo: 'coluna_opcional_faltando', tabela: 'mapas', colunas: ['VOD LINK'] },
      { codigo: 'erro_na_planilha', tabela: 'rounds', quantos: 1 },
      { codigo: 'link_estranho', tabela: 'rounds', quantos: 1 },
      { codigo: 'tabela_vazia', tabela: 'eventos' },
    ]);
  });

  it('muito menor que antes: segura, avisa, e o administrador decide', async () => {
    await planilha.mandar(inteira);
    const versao = versaoDe(JSON.stringify(inteira));
    const pouca = cortar(copia(), 0.5);
    const r = await planilha.mandar(pouca);
    expect([r.status, r.corpo.erro]).toEqual([409, 'muito_menor']);
    expect(r.corpo.avisos).toContainEqual({ codigo: 'menos_linhas', tabela: 'rounds', antes: 480, agora: 240 });
    expect((await leitora.cru('GET', '/api/dados')).headers.get('ETag')).toBe(`"${versao}"`);
    expect((await chefe.get<RespostaEu>('/api/eu')).corpo.admin!.remessaSegurada).toBe(true);
    expect((await planilha.conferir<RespostaDaConferencia>(pouca)).corpo).toEqual({ precisa: false, situacao: 'segurada' });
    await planilha.mandar(pouca); // a mesma de novo não empilha
    expect(await s.sql('SELECT estado FROM remessas ORDER BY id')).toEqual([{ estado: 'atual' }, { estado: 'segurada' }]);

    // descartada: não volta sozinha; a boa continua valendo
    const { segurada } = await painel();
    expect((await chefe.post(`/api/admin/dados/${segurada!.id + 7}/usar`)).corpo.erro).toBe('estado_errado');
    expect((await chefe.post(`/api/admin/dados/${segurada!.id}/descartar`)).status).toBe(200);
    expect((await planilha.conferir<RespostaDaConferencia>(pouca)).corpo).toEqual({ precisa: false, situacao: 'descartada' });
    expect((await leitora.cru('GET', '/api/dados')).headers.get('ETag')).toBe(`"${versao}"`);

    // mandada de novo de propósito, volta a esperar; aceita, passa a valer
    await planilha.mandar(pouca);
    expect((await chefe.post(`/api/admin/dados/${(await painel()).segurada!.id}/usar`)).status).toBe(200);
    expect(await (await leitora.cru('GET', '/api/dados')).json()).toEqual(pouca);
    // e agora ela é a medida: igual a ela não segura mais
    const quase = cortar(copia(), 0.45);
    expect((await planilha.mandar(quase)).status).toBe(200);
  });

  it('as linhas estão lá mas as células foram apagadas: também segura; a boa chegando, a segurada some', async () => {
    await planilha.mandar(inteira);
    const vazada = copia();
    vazada.tabelas.rounds.linhas = vazada.tabelas.rounds.linhas.map((l, i) => (i ? l.map((v, j) => (j >= 20 ? '' : v)) : l));
    const r = await planilha.mandar(vazada);
    expect(r.corpo.avisos?.map((a) => a.codigo)).toEqual(['menos_celulas']);
    const boa = copia();
    boa.tabelas.rounds.linhas.push([...boa.tabelas.rounds.linhas[1]!]);
    expect((await planilha.mandar(boa)).status).toBe(200);
    expect((await painel()).segurada).toBeNull();
  });

  it('guarda as anteriores e volta para uma delas', async () => {
    const versoes: Remessa[] = [];
    for (let i = 0; i < 6; i++) {
      const r = copia();
      r.tabelas.rounds.linhas[1]![0] = `Versao ${i}`;
      versoes.push(r);
      expect((await planilha.mandar(r)).status).toBe(200);
      await s.andar(MINUTO);
    }
    const antes = await painel();
    expect(antes.anteriores.map((a) => a.versao)).toEqual([4, 3, 2].map((i) => versaoDe(JSON.stringify(versoes[i]))));
    expect((await chefe.post(`/api/admin/dados/${antes.anteriores[1]!.id}/voltar`)).status).toBe(200);
    expect(await (await leitora.cru('GET', '/api/dados')).json()).toEqual(versoes[3]);
    // a planilha continua com a versão ruim: não troca sozinha. Mudou: aí troca.
    expect((await planilha.conferir<RespostaDaConferencia>(versoes[5]!)).corpo).toEqual({ precisa: false, situacao: 'descartada' });
    const consertada = copia();
    expect((await planilha.conferir<RespostaDaConferencia>(consertada)).corpo.precisa).toBe(true);
    expect((await planilha.mandar(consertada)).status).toBe(200);
    expect((await chefe.post('/api/admin/dados/999/voltar')).status).toBe(404);
    expect((await chefe.post('/api/admin/dados/abc/voltar')).status).toBe(400);
  });

  it('guarda também a última de cada dia da semana, e nenhum pedaço fica sobrando', async () => {
    for (let dia = 0; dia < 10; dia++) {
      for (let i = 0; i < 2; i++) {
        const r = copia();
        r.tabelas.rounds.linhas[1]![0] = `Dia ${dia} vez ${i}`;
        await planilha.mandar(r);
      }
      await s.andar(DIA);
    }
    const { anteriores } = await painel();
    expect(anteriores.length).toBeGreaterThanOrEqual(7);
    expect(anteriores.length).toBeLessThanOrEqual(10);
    expect(await s.sql('SELECT COUNT(*) AS n FROM pedacos WHERE remessa_id NOT IN (SELECT id FROM remessas)')).toEqual([{ n: 0 }]);
  });

  it('um envio atrasado não passa por cima de um mais novo', async () => {
    const agora = await s.agora();
    await planilha.mandar(inteira, { hora: agora });
    const velha = copia();
    velha.tabelas.rounds.linhas[1]![0] = 'Atrasada';
    expect((await planilha.mandar(velha, { hora: agora - MINUTO })).corpo.erro).toBe('velha');
    expect((await painel()).ultimaRecusa).toBeNull();
  });
});

describe('uma planilha grande', () => {
  beforeAll(async () => {
    s = await subir();
    chefe = await s.instalar();
    planilha = await s.planilha(chefe);
  });
  afterAll(() => s.parar());

  it('o dobro de uma temporada, com tudo preenchido, ainda cabe, em mais de um pedaço', async () => {
    const grande = inventar({ mapas: 800 });
    // (texto sorteado para não comprimir: força mais de 1 MB)
    let n = 1;
    for (const linha of grande.tabelas.rounds.linhas.slice(1)) linha[14] = versaoDe(String(n++)) + versaoDe(String(n++));
    const texto = JSON.stringify(grande);
    const corpo = gzipSync(texto);
    expect(corpo.byteLength).toBeGreaterThan(1024 * 1024);
    expect((await planilha.mandar(corpo)).status).toBe(200);
    expect(await s.sql('SELECT COUNT(*) AS n FROM pedacos')).toEqual([{ n: Math.ceil(corpo.byteLength / 1024 / 1024) }]);
    const r = await chefe.cru('GET', '/api/dados');
    expect(versaoDe(await r.text())).toBe(versaoDe(texto));
  });
});

