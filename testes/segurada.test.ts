import { gunzipSync } from 'node:zlib';
import { beforeEach, describe, expect, it } from 'vitest';
import { versaoDe } from '../ferramentas/assinar.ts';
import { inventar } from '../ferramentas/inventar.ts';
import type { AvisoDaRemessa, Remessa, RespostaAdminDados, RespostaChaveDeEnvio, RespostaDaConferencia, RespostaRegistro, RespostaSituacaoDosDados } from '../shared/contrato';
import { type Contagem, contarTabelas, estranhaEADoAr } from '../servidor/conferir-remessa';
import { type Folha, Google, HOJE, type Pedido, planilha } from './google';
import { type Aparelho, DIA, HORA, MINUTO, type Planilha, type Servidor, subir } from './servidor';

/** Os dados bem menores que os do ar: quando esperam a decisão do administrador e quando entram sozinhos. */

let s: Servidor;
let chefe: Aparelho;
const inteira = inventar({ mapas: 40 });
const LINHAS = { mapas: 40, rounds: 480, eventos: inteira.tabelas.eventos.linhas.length - 1 };

/** A mesma planilha com uma célula mudada: outra versão, do mesmo tamanho. */
function vez(n: number, de: Remessa = inteira): Remessa {
  const r = structuredClone(de);
  r.tabelas.rounds.linhas[1]![14] = `Plano ${n}`;
  return r;
}
const cortar = (r: Remessa, quanto: number): Remessa => {
  for (const t of Object.values(r.tabelas)) t.linhas.length = 1 + Math.floor((t.linhas.length - 1) * quanto);
  return r;
};
/** Como a chave de ordenar que escorregou: embaixo da tabela, linhas só com um número na coluna A. */
const comSujeira = (r: Remessa): Remessa => {
  const suja = structuredClone(r);
  for (let i = 0; i < 39; i++) suja.tabelas.mapas.linhas.push([String(4000 + i)]);
  return suja;
};
/** A tabela dos mapas colada duas vezes, com todas as colunas. */
const emDobro = (r: Remessa): Remessa => {
  const dobro = structuredClone(r);
  dobro.tabelas.mapas.linhas.push(...structuredClone(dobro.tabelas.mapas.linhas.slice(1)));
  return dobro;
};

/** Como o site contava até 30/12: qualquer linha com uma célula escrita. */
function contarComoAntes(r: Remessa): Contagem {
  const contar = (linhas: string[][]) => {
    const cheias = linhas.slice(1).map((l) => l.filter((c) => c !== '' && c !== 'FALSE' && c !== 'FALSO').length);
    return { linhas: cheias.filter(Boolean).length, celulas: cheias.reduce((soma, n) => soma + n, 0) };
  };
  const { mapas, rounds, eventos } = r.tabelas;
  return { mapas: contar(mapas.linhas), rounds: contar(rounds.linhas), eventos: contar(eventos.linhas) };
}

const texto = (r: Remessa): string => JSON.stringify(r);
const painel = async () => (await chefe.get<RespostaAdminDados>('/api/admin/dados')).corpo;
const noAr = async () => (await chefe.cru('GET', '/api/dados')).headers.get('ETag')!.replaceAll('"', '');
const situacao = async (quem = chefe, cabecalhos = {}) => (await quem.get<RespostaSituacaoDosDados>('/api/dados/situacao', cabecalhos)).corpo;
const registro = async () => (await chefe.get<RespostaRegistro>('/api/admin/registro')).corpo.eventos.map((e) => e.tipo);

/** Deixa no banco o que o programa antigo deixou: as contagens feitas do jeito dele, sem dizer qual, uma no ar e outra segurada. */
async function comoEstavaNoAr(guardadas: readonly Remessa[], atual: Remessa, segurada: Remessa): Promise<void> {
  const estado = (qual: string, r: Remessa) => s.sql('UPDATE remessas SET estado = ? WHERE versao = ? RETURNING id', qual, versaoDe(texto(r)));
  expect(await estado('segurada', segurada)).toHaveLength(1);
  expect(await estado('atual', atual)).toHaveLength(1);
  for (const r of [...guardadas, atual, segurada]) await s.sql('UPDATE remessas SET contagem = ? WHERE versao = ?', JSON.stringify(contarComoAntes(r)), versaoDe(texto(r)));
  const [antes, agora] = [contarComoAntes(atual).mapas.linhas, contarComoAntes(segurada).mapas.linhas];
  const avisos: AvisoDaRemessa[] = [{ codigo: 'menos_linhas', tabela: 'mapas', antes, agora }];
  await s.sql('UPDATE remessas SET avisos = ? WHERE versao = ?', JSON.stringify(avisos), versaoDe(texto(segurada)));
}

beforeEach(async () => {
  s = await subir();
  chefe = await s.instalar();
  return () => s.parar();
});

describe('o caso de 29/12, do começo ao fim, com o script que está na planilha', () => {
  const suja = (abas: Record<string, Folha>): Record<string, Folha> => ({ ...abas, [HOJE.mapas]: [...abas[HOJE.mapas]!, ...Array.from({ length: 39 }, (_, i) => [String(4000 + i)])] });

  /** Uma passada do script. Ele fala com o servidor de verdade: cada resposta é buscada, e o script recomeça já com ela. */
  async function passar(abas: Record<string, Folha>, chave: string) {
    const respostas = new Map<string, { codigo: number; texto: string }>();
    for (;;) {
      const g = new Google(abas);
      g.propriedades.set('site_endereco', 'https://site.exemplo');
      g.propriedades.set('site_senha', chave);
      g.agora = await s.agora();
      let falta: Pedido | null = null;
      g.responder = (p) => {
        const tem = respostas.get(p.caminho);
        if (!tem) falta ??= p;
        return tem ?? 'caiu';
      };
      g.rodar('siteAtualizarAgora');
      const pedido = falta as Pedido | null;
      if (!pedido) {
        const mandada = g.pedidos.find((p) => p.caminho === '/api/envio');
        return {
          caminhos: g.pedidos.map((p) => p.caminho),
          conferencia: JSON.parse(respostas.get('/api/envio/conferir')!.texto) as RespostaDaConferencia,
          remessa: mandada && (JSON.parse(gunzipSync(mandada.corpo).toString()) as Remessa),
          mensagem: g.avisos.join(),
        };
      }
      const r = await s.buscar(pedido.caminho, { method: 'POST', headers: pedido.cabecalhos, body: new Uint8Array(pedido.corpo) });
      respostas.set(pedido.caminho, { codigo: r.status, texto: await r.text() });
    }
  }

  it('a segurada que já está no banco entra sozinha quando o script só pergunta a versão', async () => {
    const { chave } = (await chefe.post<RespostaChaveDeEnvio>('/api/admin/dados/chave')).corpo;
    const normais: Remessa[] = [];
    for (let i = 0; i < 4; i++) {
      normais.push((await passar(planilha(vez(i)), chave)).remessa!);
      await s.andar(10 * MINUTO);
    }
    // a leitura que caiu bem nos 4 minutos da sujeira, e a de depois da limpeza
    const inflada = (await passar(suja(planilha(vez(3))), chave)).remessa!;
    expect(contarComoAntes(inflada).mapas.linhas).toBe(79);
    await s.andar(10 * MINUTO);
    const limpa = planilha(vez(5));
    const boa = (await passar(limpa, chave)).remessa!;
    await comoEstavaNoAr(normais, inflada, boa);

    // é assim que o banco está quando o conserto vai ao ar
    expect(await noAr()).toBe(versaoDe(texto(inflada)));
    expect((await painel()).segurada).toMatchObject({ versao: versaoDe(texto(boa)), avisos: [{ codigo: 'menos_linhas', tabela: 'mapas', antes: 79, agora: 40 }] });
    expect((await situacao()).planilha?.segurada).toBe(true);
    await s.andar(5 * HORA);

    const passada = await passar(limpa, chave);
    expect(passada.caminhos).toEqual(['/api/envio/conferir']);
    expect(passada.conferencia).toEqual({ precisa: false, situacao: 'atual' });
    expect(passada.mensagem).toContain('o site já está com os dados de agora');

    expect(await noAr()).toBe(versaoDe(texto(boa)));
    expect(await (await chefe.cru('GET', '/api/dados')).json()).toEqual(boa);
    const depois = await painel();
    expect(depois.segurada).toBeNull();
    expect(depois.atual).toMatchObject({ linhas: LINHAS, avisos: [] });
    expect(depois.anteriores[0]!.versao).toBe(versaoDe(texto(inflada)));
    const agora = await s.agora();
    const { conferidaEm, planilha: daPlanilha } = await situacao();
    expect(agora - conferidaEm!).toBeLessThan(MINUTO);
    expect(daPlanilha).toMatchObject({ segurada: false });
    expect((await registro())[0]).toBe('dados_entraram_sozinhos');

    // e segue a vida: a mesma de novo, e uma mudança
    await s.andar(10 * MINUTO);
    expect((await passar(limpa, chave)).conferencia).toEqual({ precisa: false, situacao: 'atual' });
    expect((await passar(planilha(vez(6)), chave)).conferencia.situacao).toBe('diferente');
    expect((await painel()).segurada).toBeNull();
    expect((await registro()).filter((t) => t === 'dados_entraram_sozinhos')).toHaveLength(1);
  });

  it('se acontecer de novo, nada chega a ser segurado', async () => {
    const { chave } = (await chefe.post<RespostaChaveDeEnvio>('/api/admin/dados/chave')).corpo;
    await passar(planilha(inteira), chave);
    for (const abas of [suja(planilha(inteira)), planilha(vez(2))]) {
      await s.andar(10 * MINUTO);
      expect((await passar(abas, chave)).caminhos).toEqual(['/api/envio/conferir', '/api/envio']);
      const { atual, segurada } = await painel();
      expect([atual!.linhas, segurada]).toEqual([LINHAS, null]);
    }
  });
});

describe('o que entra sozinho e o que espera', () => {
  let p: Planilha;
  const mandar = async (r: Remessa) => (await p.mandar(r)).corpo;
  const conferir = async (r: Remessa) => (await p.conferir<RespostaDaConferencia>(r)).corpo;
  beforeEach(async () => {
    p = await s.planilha(chefe);
  });

  it('a que está no ar tem a tabela colada em dobro, com todas as colunas: a normal entra', async () => {
    for (let i = 0; i < 3; i++) await mandar(vez(i));
    expect((await mandar(emDobro(vez(3)))).situacao).toBe('gravada');
    expect((await painel()).atual!.linhas.mapas).toBe(80);
    expect((await mandar(vez(4))).situacao).toBe('gravada');
    expect((await painel()).atual!.linhas.mapas).toBe(40);
  });

  it('em dobro no ar, e a normal já segurada pelo programa antigo: entra na conferência', async () => {
    const guardadas = [0, 1, 2].map((i) => vez(i));
    for (const r of [...guardadas, emDobro(vez(3)), vez(4)]) await mandar(r);
    await comoEstavaNoAr(guardadas, emDobro(vez(3)), vez(4));
    expect(await conferir(vez(4))).toEqual({ precisa: false, situacao: 'atual' });
    expect(await noAr()).toBe(versaoDe(texto(vez(4))));
  });

  it('em dobro desde a primeira vez: ninguém diz qual é a normal, e o administrador decide', async () => {
    await mandar(emDobro(inteira));
    expect((await mandar(vez(1))).erro).toBe('muito_menor');
    expect(await conferir(vez(1))).toEqual({ precisa: false, situacao: 'segurada' });
  });

  it('aba apagada de verdade continua segurada, conferida quantas vezes for, também com as contagens antigas', async () => {
    const guardadas = [0, 1, 2, 3].map((i) => vez(i));
    for (const r of guardadas) await mandar(r);
    const pouca = cortar(vez(4), 0.5);
    expect((await mandar(pouca)).avisos).toContainEqual({ codigo: 'menos_linhas', tabela: 'mapas', antes: 40, agora: 20 });
    await comoEstavaNoAr(guardadas, guardadas[3]!, pouca);
    for (let i = 0; i < 3; i++) {
      await s.andar(10 * MINUTO);
      expect(await conferir(pouca)).toEqual({ precisa: false, situacao: 'segurada' });
    }
    expect(await noAr()).toBe(versaoDe(texto(guardadas[3]!)));
    expect((await painel()).segurada!.avisos.map((a) => a.tabela)).toEqual(['mapas', 'rounds', 'eventos']);
    // só a contagem mudou de jeito: o que foi guardado continua igual
    expect(await (await chefe.cru('GET', '/api/dados')).json()).toEqual(guardadas[3]);
  });

  it('sujeira numa tabela não deixa passar o que foi apagado em outra', async () => {
    for (let i = 0; i < 3; i++) await mandar(vez(i));
    await mandar(emDobro(vez(3)));
    const semRounds = vez(4);
    semRounds.tabelas.rounds.linhas.length = 200;
    expect((await mandar(semRounds)).erro).toBe('muito_menor');
  });

  it('linhas apagadas com sujeira no lugar delas: segura do mesmo jeito', async () => {
    await mandar(inteira);
    expect((await mandar(comSujeira(cortar(vez(1), 0.5)))).erro).toBe('muito_menor');
  });

  it('a coluna do mapa apagada de uma aba inteira: não entra', async () => {
    await mandar(inteira);
    const semMapa = vez(1);
    for (const linha of semMapa.tabelas.rounds.linhas.slice(1)) linha[11] = '';
    expect((await mandar(semMapa)).erro).toBe('vazia');
    for (const linha of semMapa.tabelas.rounds.linhas.slice(1, 100)) linha[11] = 'Lair';
    expect((await mandar(semMapa)).erro).toBe('muito_menor');
  });

  it('depois de voltar para uma versão, as mais novas que ela não servem de exemplo', async () => {
    const boas = [0, 1, 2].map((i) => vez(i));
    for (const r of boas) await mandar(r);
    // a planilha perde linhas aos poucos, e cada perda passa
    for (const quanto of [0.82, 0.7, 0.6]) expect((await mandar(cortar(vez(9), quanto))).situacao).toBe('gravada');
    const { id } = (await painel()).anteriores.find((a) => a.linhas.mapas === 40)!;
    expect((await chefe.post(`/api/admin/dados/${id}/voltar`)).status).toBe(200);
    expect((await mandar(cortar(vez(10), 0.6))).erro).toBe('muito_menor');
  });

  it('a planilha voltou a ter o que está no ar: a segurada some, com o aviso', async () => {
    for (const devolver of [() => conferir(inteira), () => mandar(inteira)]) {
      await mandar(inteira);
      await mandar(cortar(vez(1), 0.5));
      expect((await situacao()).planilha!.segurada).toBe(true);
      await devolver();
      expect((await situacao()).planilha!.segurada).toBe(false);
      expect((await painel()).segurada).toBeNull();
    }
  });

  it('a situação da planilha só vai para o administrador, com a hora do último contato, mesmo com uma segurada', async () => {
    const leitora = await s.pessoa(chefe, 'leitora');
    await mandar(inteira);
    const pouca = cortar(vez(1), 0.5);
    await mandar(pouca);
    await s.andar(3 * HORA);
    await conferir(pouca);
    const { conferidaEm, planilha: daPlanilha } = await situacao();
    const agora = await s.agora();
    expect(daPlanilha!.segurada).toBe(true);
    expect(agora - daPlanilha!.contato!).toBeLessThan(MINUTO);
    expect(agora - conferidaEm!).toBeGreaterThanOrEqual(3 * HORA);
    expect(await situacao(leitora)).not.toHaveProperty('planilha');
    expect(await situacao(chefe, { 'X-Ver-Como': 'staff' })).not.toHaveProperty('planilha');
  });

  it('a contagem antiga é refeita uma vez só, e a de hoje diz de que jeito foi feita', async () => {
    await mandar(vez(0));
    await mandar(vez(1));
    await s.sql('UPDATE remessas SET contagem = ?', JSON.stringify(contarComoAntes(comSujeira(vez(1)))));
    await s.andar(DIA);
    await mandar(vez(2));
    const linhas = await s.sql<{ contagem: string }>("SELECT contagem FROM remessas WHERE estado = 'atual' OR versao = ?", versaoDe(texto(vez(1))));
    expect(linhas.map((l) => JSON.parse(l.contagem) as unknown)).toEqual(Array(2).fill({ ...contarTabelas(inteira.tabelas), regra: 2 }));
  });
});

describe('a conta, sozinha', () => {
  const com = (mapas: number, rounds = 1000): Contagem => ({ mapas: { linhas: mapas, celulas: mapas * 30 }, rounds: { linhas: rounds, celulas: rounds * 30 }, eventos: { linhas: 0, celulas: 0 } });

  it('só conta a linha com as colunas-chave, e só as células dela', () => {
    const limpa = contarTabelas(inteira.tabelas);
    expect({ mapas: limpa.mapas.linhas, rounds: limpa.rounds.linhas, eventos: limpa.eventos.linhas }).toEqual(LINHAS);
    expect(limpa).toEqual(contarComoAntes(inteira));
    const suja = comSujeira(inteira);
    suja.tabelas.rounds.linhas.push(['4100'], ['', '', '', '1'], ['  ', '', '', '', '', '', '', '', '', '', '', 'Lair']);
    suja.tabelas.eventos.linhas.push(['4100'], ['', '', '', '', '', '', '', '', 'Kill']);
    expect(contarTabelas(suja.tabelas)).toEqual(limpa);
  });

  it('a estranha é a do ar só quando duas das últimas concordam', () => {
    expect(estranhaEADoAr(com(855), com(431), [com(431), com(430), com(429)])).toBe(true);
    expect(estranhaEADoAr(com(855), com(431), [com(855), com(430), com(429)])).toBe(true);
    expect(estranhaEADoAr(com(855), com(431), [com(855), com(855), com(429)])).toBe(false);
    expect(estranhaEADoAr(com(855), com(431), [com(431)])).toBe(false);
    expect(estranhaEADoAr(com(855), com(431), [])).toBe(false);
  });

  it('dado apagado não passa por ter tido esse tamanho há dias, nem com a tabela crescendo', () => {
    expect(estranhaEADoAr(com(431), com(300), [com(430), com(429), com(428)])).toBe(false);
    expect(estranhaEADoAr(com(431), com(330), [com(420), com(400), com(330)])).toBe(false);
    // encolheram duas tabelas, e as últimas só explicam uma
    expect(estranhaEADoAr(com(855), com(431, 500), [com(431), com(430), com(429)])).toBe(false);
  });
});
