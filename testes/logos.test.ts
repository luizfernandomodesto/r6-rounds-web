/** As logos dos times: o administrador envia, todo mundo que pode vê, e ninguém descobre por elas um time escondido. */
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { inventar } from '../ferramentas/inventar.ts';
import type { Remessa, RespostaRegistro, RespostaSituacaoDosDados } from '../shared/contrato';
import { chaveDoTime, chavesDaLogo, type ModoDaLogo, QUADRO_DA_LOGO, type RespostaLogos, type RespostaTimeNovo, type RespostaTimes } from '../shared/times';
import { type Item, TELAS } from '../shared/visao';
import { conferirImagem as conferirNoQuadro } from '../servidor/imagem';
import { pedaco, png, pngPesado, vp8, vp8l, webp } from './apoio/imagens';
import { type Aparelho, type Planilha, type Servidor, subir } from './servidor';

const conferirImagem = (b: Uint8Array) => conferirNoQuadro(b, QUADRO_DA_LOGO);

const ITENS: readonly Item[] = [...TELAS].flatMap(([tela, quadrados]) => [tela, ...quadrados]);

describe('o time pelo nome', () => {
  it('maiúscula, espaço, ponto, acento, sigla e apelido dão a mesma chave', () => {
    for (const nome of ['Araras FC', 'araras fc', ' ARARAS  F.C. ', 'Ararás-FC']) expect(chaveDoTime(nome)).toBe('ararasfc');
    for (const nome of ['Cloud9', 'cloud 9', 'C9']) expect(chaveDoTime(nome)).toBe('c9');
    for (const nome of ['', ' ', '-', '?']) expect(chaveDoTime(nome)).toBe('');
    expect(chaveDoTime('チーム')).not.toBe('');
  });

  it('o time de base tem a chave dele e procura a logo do principal depois', () => {
    for (const nome of ['Araras AC', 'araras Academy', 'ARARAS acad']) expect(chavesDaLogo(nome)).toEqual(['araras-academy', 'araras']);
    expect(chaveDoTime('DarkZero AC')).toBe(chaveDoTime('dz academy'));
    expect(chavesDaLogo('Araras')).toEqual(['araras']);
    expect(chaveDoTime('AC')).toBe('ac');
  });
});

describe('a imagem conferida pelos bytes', () => {
  it('aceita o que o navegador faz, e guarda só a imagem', () => {
    const limpo = png();
    expect(conferirImagem(limpo)).toEqual({ tipo: 'image/png', bytes: limpo });
    // a câmera, o texto e a animação saem
    const sujo = png({ extra: [pedaco('eXIf', Buffer.from('onde a foto foi tirada')), pedaco('tEXt', Buffer.from('quem fez')), pedaco('acTL', Buffer.alloc(8))] });
    expect(conferirImagem(sujo)!.bytes).toEqual(limpo);
    const semPerda = webp(['VP8L', vp8l(144, 108)]);
    expect(conferirImagem(semPerda)).toEqual({ tipo: 'image/webp', bytes: semPerda });
    expect(conferirImagem(webp(['VP8 ', vp8(144, 108, { primeira: 8, pontos: 20 })]))?.tipo).toBe('image/webp');
    // o perfil de cor sai, com o aviso dele, e o resto fica igual
    const tela = (perfil: number) => Buffer.from([0x10 | perfil, 0, 0, 0, 143, 0, 0, 107, 0, 0]);
    const comPerfil = webp(['VP8X', tela(0x20)], ['ICCP', Buffer.from('<script>1</script>')], ['VP8L', vp8l(144, 108)]);
    expect(conferirImagem(comPerfil)!.bytes).toEqual(webp(['VP8X', tela(0)], ['VP8L', vp8l(144, 108)]));
    // as que já vêm com o site são todas aceitas
    const daCasa = new Uint8Array(readFileSync(new URL('../telas/public/times/generica.webp', import.meta.url)));
    expect(conferirImagem(daCasa)?.tipo).toBe('image/webp');
  });

  it('recusa o resto', () => {
    const tela = Buffer.alloc(10);
    const ruins: Record<string, Uint8Array> = {
      vazio: new Uint8Array(),
      svg: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>'),
      jpg: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16]),
      'PNG grande demais': png({ largura: 145 }),
      'PNG alto demais': png({ altura: 109 }),
      'PNG cortado': png().slice(0, -5),
      'PNG com algo depois do fim': new Uint8Array([...png(), 1]),
      'PNG com menos pontos do que diz': png({ altura: 30, linhas: 20 }),
      'PNG com mais pontos do que diz (bomba)': png({ altura: 30, linhas: 5000 }),
      'WebP grande demais': webp(['VP8L', vp8l(145, 20)]),
      'WebP com animação': webp(['VP8X', tela], ['ANIM', Buffer.alloc(6)], ['VP8L', vp8l(1, 1)]),
      'WebP com dados da câmera': webp(['VP8L', vp8l(9, 9)], ['EXIF', Buffer.from('x')]),
      'WebP sem imagem': webp(['ICCP', Buffer.alloc(4)]),
      'WebP com a tela de outro tamanho': webp(['VP8X', tela], ['VP8L', vp8l(9, 9)]),
      'WebP só com o cabeçalho': webp(['VP8L', vp8l(144, 108, 4)]),
      'WebP com perda sem os pontos': webp(['VP8 ', vp8(144, 108, { primeira: 8, pontos: 8 })]),
      'WebP com perda e a primeira parte vazia': webp(['VP8 ', vp8(144, 108, { primeira: 0, pontos: 20 })]),
      'WebP cortado': webp(['VP8L', vp8l(9, 9)]).slice(0, -2),
    };
    for (const [nome, bytes] of Object.entries(ruins)) expect(conferirImagem(bytes), nome).toBeNull();
  });
});

describe('as logos no servidor', () => {
  let s: Servidor;
  let chefe: Aparelho;
  let jogadora: Aparelho & { id: string };
  let planilha: Planilha;
  const inteira = inventar({ mapas: 40 });
  const VERMELHA = png();
  const AZUL = png({ cor: [20, 40, 220, 255] });
  const emData = (b: Uint8Array): string => `data:image/png;base64,${Buffer.from(b).toString('base64')}`;

  const enviar = (a: Aparelho, chave: string, modo: string, bytes: Uint8Array = VERMELHA, cabecalhos = {}) => a.post(`/api/admin/times/${encodeURIComponent(chave)}/logo/${modo}`, bytes, cabecalhos);
  const tirar = (a: Aparelho, chave: string, modo: ModoDaLogo) => a.post(`/api/admin/times/${chave}/logo/${modo}/tirar`, {});
  const logosDe = async (a: Aparelho, cabecalhos = {}) => (await a.get<RespostaLogos>('/api/logos', cabecalhos)).corpo;
  const versaoNaSituacao = async (a: Aparelho) => (await a.get<RespostaSituacaoDosDados>('/api/dados/situacao')).corpo.logos;
  const times = async () => (await chefe.get<RespostaTimes>('/api/admin/times')).corpo.times;
  const trocarNome = (de: string, para: string): Remessa => JSON.parse(JSON.stringify(inteira).replaceAll(JSON.stringify(de), JSON.stringify(para))) as Remessa;
  const registro = async () => (await chefe.get<RespostaRegistro>('/api/admin/registro')).corpo.eventos;

  beforeEach(async () => {
    s = await subir();
    chefe = await s.instalar();
    jogadora = await s.pessoa(chefe, 'jogadora');
    planilha = await s.planilha(chefe);
    await planilha.mandar(inteira);
    return () => s.parar();
  });

  it('enviar, trocar e tirar: todos veem na hora, e a versão muda a cada vez', async () => {
    expect(await logosDe(jogadora)).toEqual({ versao: '', logos: {} });
    expect(await versaoNaSituacao(jogadora)).toBe('');

    expect((await enviar(chefe, 'araras', 'claro')).status).toBe(404);
    expect((await enviar(chefe, 'ararasfc', 'claro')).status).toBe(200);
    const um = await logosDe(jogadora);
    expect(um.logos).toEqual({ ararasfc: { claro: emData(VERMELHA) } });
    expect(await versaoNaSituacao(jogadora)).toBe(um.versao);

    await enviar(chefe, 'ararasfc', 'escuro', AZUL);
    await enviar(chefe, 'ararasfc', 'claro', AZUL);
    const dois = await logosDe(jogadora);
    expect(dois.logos).toEqual({ ararasfc: { claro: emData(AZUL), escuro: emData(AZUL) } });
    expect(dois.versao).not.toBe(um.versao);

    // a versão muda mesmo quando a imagem é a de antes: outra pessoa pode ter visto a do meio
    await enviar(chefe, 'ararasfc', 'claro', AZUL);
    expect((await logosDe(jogadora)).versao).not.toBe(dois.versao);

    await tirar(chefe, 'ararasfc', 'claro');
    await tirar(chefe, 'ararasfc', 'claro');
    expect((await logosDe(jogadora)).logos).toEqual({ ararasfc: { escuro: emData(AZUL) } });
    await tirar(chefe, 'ararasfc', 'escuro');
    expect(await logosDe(jogadora)).toEqual({ versao: '', logos: {} });

    const eventos = (await registro()).filter((e) => e.tipo.endsWith('_logo'));
    expect(eventos.map((e) => [e.tipo, e.quem, e.alvo, e.detalhe])).toEqual([
      ['tirou_logo', 'Dona Chefe', 'Araras FC', { modo: 'escuro' }],
      ['tirou_logo', 'Dona Chefe', 'Araras FC', { modo: 'claro' }],
      ...['claro', 'claro', 'escuro', 'claro'].map((modo) => ['trocou_logo', 'Dona Chefe', 'Araras FC', { modo }]),
    ]);
  });

  it('só administrador envia, só de dentro do site, e só quem entrou vê', async () => {
    await enviar(chefe, 'ararasfc', 'claro');
    const fora = s.aparelho();
    expect((await fora.get('/api/logos')).status).toBe(401);
    expect((await enviar(fora, 'ararasfc', 'claro')).status).toBe(401);
    expect((await enviar(jogadora, 'ararasfc', 'claro')).status).toBe(403);
    expect((await tirar(jogadora, 'ararasfc', 'claro')).status).toBe(403);
    expect((await jogadora.get('/api/admin/times')).status).toBe(403);
    expect((await jogadora.post('/api/admin/times', { nome: 'Outro' })).status).toBe(403);
    expect((await jogadora.post('/api/admin/times/ararasfc/passar', { para: 'x' })).status).toBe(403);
    expect((await jogadora.post('/api/admin/times/ararasfc/apagar', {})).status).toBe(403);
    expect((await enviar(chefe, 'ararasfc', 'claro', AZUL, { Origin: 'https://outro.exemplo' })).status).toBe(403);
    expect((await logosDe(chefe)).logos).toEqual({ ararasfc: { claro: emData(VERMELHA) } });
    // nenhuma cópia fica no navegador nem no caminho
    expect((await jogadora.cru('GET', '/api/logos')).headers.get('Cache-Control')).toContain('no-store');
  });

  it('confere a imagem de novo: tipo, tamanho e modo', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>');
    expect(await enviar(chefe, 'ararasfc', 'claro', new Uint8Array(svg))).toMatchObject({ status: 415, corpo: { erro: 'imagem_invalida' } });
    expect((await enviar(chefe, 'ararasfc', 'claro', new Uint8Array(64 * 1024 + 1))).status).toBe(413);
    expect((await enviar(chefe, 'ararasfc', 'roxo')).status).toBe(404);
    expect((await enviar(chefe, 'ararasfc', 'claro', VERMELHA, { 'Content-Type': 'image/svg+xml' })).status).toBe(400);
    expect(await logosDe(chefe)).toEqual({ versao: '', logos: {} });
  });

  it('tem um teto de espaço, e trocar uma imagem não conta duas vezes', async () => {
    const pesada = pngPesado();
    expect(pesada.length).toBeGreaterThan(61_000);
    let status = 200;
    let n = 0;
    for (; status === 200 && n < 40; n++) {
      const { chave } = (await chefe.post<RespostaTimeNovo>('/api/admin/times', { nome: `Time ${n}` })).corpo;
      status = (await enviar(chefe, chave, 'claro', pesada)).status;
    }
    expect(status).toBe(507);
    expect(n).toBeGreaterThan(20);
    expect((await enviar(chefe, 'time0', 'claro', pesada)).status).toBe(200);
  });

  it('quem não vê o nome do adversário não descobre o time pela lista nem pela versão', async () => {
    const esconder = (item: string) => chefe.post('/api/admin/visao/esconder', { papel: 'player', item });
    await chefe.post('/api/admin/times', { nome: 'Time Secreto' });
    await enviar(chefe, 'timesecreto', 'claro');
    // um time que ainda não treinou contra o nosso só o administrador vê
    expect(await logosDe(jogadora)).toEqual({ versao: '', logos: {} });
    expect(Object.keys((await logosDe(chefe)).logos)).toEqual(['timesecreto']);
    expect(await versaoNaSituacao(jogadora)).toBe('');

    await enviar(chefe, 'ararasfc', 'claro');
    const vista = await logosDe(jogadora);
    expect(Object.keys(vista.logos)).toEqual(['ararasfc']);
    // mexer no escondido não muda a versão de quem não o vê
    await enviar(chefe, 'timesecreto', 'claro', AZUL);
    expect((await logosDe(jogadora)).versao).toBe(vista.versao);

    // sem nenhuma tela com o nome do adversário, a lista fica vazia
    for (const item of ITENS) await esconder(item);
    const dados = async () => JSON.stringify(await (await jogadora.cru('GET', '/api/dados')).json());
    expect(await dados()).not.toContain('Araras FC');
    expect(await logosDe(jogadora)).toEqual({ versao: '', logos: {} });
    expect(await versaoNaSituacao(jogadora)).toBe('');
    // e o administrador, vendo como Player, vê o mesmo que ela
    expect(await logosDe(chefe, { 'X-Ver-Como': 'player' })).toEqual({ versao: '', logos: {} });
  });

  it('a logo do time principal chega a quem vê só o time de base, e a mais ninguém', async () => {
    await planilha.mandar(trocarNome('Araras FC', 'Novato AC'));
    for (const nome of ['Novato', 'Outro']) await chefe.post('/api/admin/times', { nome });
    await enviar(chefe, 'novato', 'claro');
    await enviar(chefe, 'outro', 'claro');
    expect((await logosDe(jogadora)).logos).toEqual({ novato: { claro: emData(VERMELHA) } });
    for (const item of ITENS) await chefe.post('/api/admin/visao/esconder', { papel: 'player', item });
    expect(await logosDe(jogadora)).toEqual({ versao: '', logos: {} });
  });

  it('com qualquer tela à vista sozinha, só vem logo de time que está nos dados daquela conta', async () => {
    for (const { chave } of await times()) await enviar(chefe, chave, 'claro');
    for (const item of ITENS) await chefe.post('/api/admin/visao/esconder', { papel: 'player', item });
    let comNome = 0;
    for (const item of ITENS) {
      await chefe.post('/api/admin/visao/mostrar', { papel: 'player', item });
      const { tabelas } = (await (await jogadora.cru('GET', '/api/dados')).json()) as Remessa;
      const aVista = new Set(Object.values(tabelas).flatMap((t) => t.linhas.flat()).flatMap(chavesDaLogo));
      const chaves = Object.keys((await logosDe(jogadora)).logos);
      expect(chaves.filter((c) => !aVista.has(c)), item).toEqual([]);
      if (chaves.length) comNome++;
      await chefe.post('/api/admin/visao/esconder', { papel: 'player', item });
    }
    expect(comNome).toBeGreaterThan(5);
    expect(comNome).toBeLessThan(ITENS.length);
  });

  it('a lista de times: os da planilha, os escritos à mão, e o nome que ela não tem mais', async () => {
    expect((await times()).map((t) => t.nome)).toContain('Araras FC');
    expect((await times()).every((t) => t.nosDados && !t.adicionado)).toBe(true);
    const quantos = (await times()).length;

    // outro jeito de escrever não cria um segundo time
    expect((await chefe.post<RespostaTimeNovo>('/api/admin/times', { nome: ' ARARAS f.c. ' })).corpo.chave).toBe('ararasfc');
    expect(await times()).toHaveLength(quantos);
    for (const nome of ['', '???', 'x'.repeat(41)]) expect((await chefe.post('/api/admin/times', { nome })).status).toBe(400);

    await chefe.post('/api/admin/times', { nome: 'constructor' });
    expect((await enviar(chefe, 'constructor', 'claro')).status).toBe(200);
    expect(Object.keys((await logosDe(chefe)).logos)).toEqual(['constructor']);
    expect((await chefe.post('/api/admin/times/constructor/apagar', {})).status).toBe(200);
    expect(await times()).toHaveLength(quantos);
    expect(await logosDe(chefe)).toEqual({ versao: '', logos: {} });
    // o que está na planilha não sai da lista
    expect((await chefe.post('/api/admin/times/ararasfc/apagar', {})).status).toBe(400);
  });

  it('o time que muda de nome na planilha não perde a logo calado: ela fica na lista e passa para o nome novo', async () => {
    await enviar(chefe, 'ararasfc', 'claro');
    // só outro jeito de escrever: nada muda
    await planilha.mandar(trocarNome('Araras FC', 'ARARAS FC'));
    expect(Object.keys((await logosDe(jogadora)).logos)).toEqual(['ararasfc']);

    await planilha.mandar(trocarNome('Araras FC', 'Tucanos'));
    expect(await times()).toContainEqual({ chave: 'ararasfc', nome: 'Araras FC', nosDados: false, adicionado: false });
    const passar = (para: string) => chefe.post('/api/admin/times/ararasfc/passar', { para });
    expect((await passar('naoexiste')).status).toBe(404);
    expect((await passar('tucanos')).status).toBe(200);
    expect((await logosDe(jogadora)).logos).toEqual({ tucanos: { claro: emData(VERMELHA) } });
    expect((await times()).some((t) => t.chave === 'ararasfc')).toBe(false);
    expect((await registro())[0]).toMatchObject({ tipo: 'mudou_logo_de_time', alvo: 'Tucanos', detalhe: { de: 'Araras FC' } });
    // e a de um time que está na planilha não vai embora por engano
    expect((await chefe.post('/api/admin/times/tucanos/passar', { para: 'ospandas' })).status).toBe(400);
  });

  it('o registro junta as duas tabelas em ordem, e a de antes não ganha tipo que a versão anterior não conhece', async () => {
    await enviar(chefe, 'ararasfc', 'claro');
    await s.pessoa(chefe, 'outra');
    await chefe.post('/api/admin/times', { nome: 'Novo' });
    const eventos = await registro();
    expect(eventos.map((e) => e.tipo).slice(0, 5)).toEqual(['adicionou_time', 'entrou', 'aceitou', 'cadastro', 'trocou_logo']);
    expect(eventos.map((e) => e.id)).toEqual(eventos.map((e) => e.id).toSorted((a, b) => b - a));
    expect(await s.sql("SELECT 1 FROM registro WHERE tipo LIKE '%logo%' OR tipo LIKE '%time%'")).toEqual([]);
    await s.andar(366 * 24 * 60 * 60_000);
    await s.faxina();
    expect(await s.sql('SELECT 1 FROM registro_a_parte')).toEqual([]);
  });
});
