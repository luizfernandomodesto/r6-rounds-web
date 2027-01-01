/** O nome que o site mostra no lugar do da planilha: só o administrador troca, a planilha não muda, e ninguém descobre por ele um time escondido. */
import { beforeEach, describe, expect, it } from 'vitest';
import { inventar } from '../ferramentas/inventar.ts';
import type { Remessa, RespostaRegistro, RespostaSituacaoDosDados } from '../shared/contrato';
import { chaveDoTime, colunaDoTime, getTeamDisplayName, nomesParaEscolher, NOMES_DOS_TIMES, type RespostaLogos, type RespostaTimes } from '../shared/times';
import { type Item, TELAS } from '../shared/visao';
import { png } from './apoio/imagens';
import { type Aparelho, type Planilha, type Servidor, subir } from './servidor';

const ITENS: readonly Item[] = [...TELAS].flatMap(([tela, quadrados]) => [tela, ...quadrados]);

describe('getTeamDisplayName', () => {
  const nomes = new Map([['packer', 'For Fun'], ['dz', 'DZ Gaming']]);
  it('troca pelo time, em qualquer jeito de escrever, e deixa o resto como está', () => {
    for (const nome of ['packer', 'Packer', 'PACKER ', '4fun']) expect(getTeamDisplayName(nome, nomes)).toBe('For Fun');
    for (const nome of ['Araras FC', '', '?', '-', 'constructor', '__proto__']) expect(getTeamDisplayName(nome, nomes)).toBe(nome);
  });

  it('DarkZero e DarkZero AC são dois times: o nome de um não aparece no outro', () => {
    expect(getTeamDisplayName('DarkZero', nomes)).toBe('DZ Gaming');
    for (const nome of ['DarkZero AC', 'DZ Academy']) expect(getTeamDisplayName(nome, nomes)).toBe(nome);
    expect(getTeamDisplayName('DarkZero', new Map([['dz-academy', 'x']]))).toBe('DarkZero');
  });

  it('nenhum apelido leva a dois times, e a chave não junta um time com o de base de ninguém', () => {
    const todos = Object.entries(NOMES_DOS_TIMES).flatMap(([time, apelidos]) => apelidos.map((a) => [a, time] as const));
    expect(new Set(todos.map(([a]) => a)).size).toBe(todos.length);
    const chaves = Object.keys(NOMES_DOS_TIMES);
    expect(new Set([...chaves, ...chaves.map((c) => chaveDoTime(`${c} AC`))]).size).toBe(2 * chaves.length);
    for (const [apelido, time] of todos) expect([chaveDoTime(apelido), chaveDoTime(`${apelido} AC`)], apelido).toEqual([time, `${time}-academy`]);
  });

  it('numa lista de escolher, dois que apareceriam iguais levam o nome da planilha junto', () => {
    const nomeDe = (n: string) => getTeamDisplayName(n, nomes);
    expect([...nomesParaEscolher(['Packer', '4Fun', 'packer', 'Araras FC'], nomeDe)]).toEqual([['packer', 'For Fun (Packer)'], ['4fun', 'For Fun (4Fun)'], ['araras fc', 'Araras FC']]);
    expect([...nomesParaEscolher(['Packer', 'PACKER'], nomeDe).values()]).toEqual(['For Fun']);
    expect([...nomesParaEscolher(['Cloud Nove', 'cloud nove'], nomeDe).values()]).toEqual(['Cloud Nove']);
  });

  it('a coluna do time é a "Team" mesmo quando a aba tem "Opponent" (na Kill Timings, um jogador)', () => {
    expect(colunaDoTime(['Date', 'Team', 'Map', 'Player', 'Opponent'])).toBe(1);
    expect(colunaDoTime(['Date', 'Map'])).toBe(-1);
  });
});

describe('o nome exibido no servidor', () => {
  let s: Servidor;
  let chefe: Aparelho;
  let jogadora: Aparelho & { id: string };
  let planilha: Planilha;
  const inteira = inventar({ mapas: 40 });
  const trocarNome = (de: string, para: string, em: Remessa = inteira): Remessa => JSON.parse(JSON.stringify(em).replaceAll(JSON.stringify(de), JSON.stringify(para))) as Remessa;
  /** Com os times de que este teste fala no lugar de dois inventados. */
  const comPacker = trocarNome('Os Pandas', 'DarkZero', trocarNome('Capivaras', 'Packer'));

  const renomear = (a: Aparelho, chave: string, nome: string, cabecalhos = {}) => a.post<{ erro?: string; time?: string }>(`/api/admin/times/${encodeURIComponent(chave)}/nome`, { nome }, cabecalhos);
  const restaurar = (a: Aparelho, chave: string) => a.post(`/api/admin/times/${chave}/nome/tirar`, {});
  const nomesDe = async (a: Aparelho, cabecalhos = {}) => (await a.get<RespostaLogos>('/api/logos', cabecalhos)).corpo.nomes;
  const versaoDe = async (a: Aparelho) => (await a.get<RespostaLogos>('/api/logos')).corpo.versao;
  const naSituacao = async (a: Aparelho) => (await a.get<RespostaSituacaoDosDados>('/api/dados/situacao')).corpo.logos;
  const times = async () => (await chefe.get<RespostaTimes>('/api/admin/times')).corpo.times;
  const guardados = () => s.sql('SELECT chave, nome, exibido FROM nomes_dos_times ORDER BY chave');
  const registro = async () => (await chefe.get<RespostaRegistro>('/api/admin/registro')).corpo.eventos.filter((e) => e.tipo.endsWith('_nome_de_time')).map((e) => [e.tipo, e.quem, e.alvo, e.detalhe]);
  const dadosDe = async (a: Aparelho) => JSON.stringify(await (await a.cru('GET', '/api/dados')).json());
  const porLogo = (chave: string) => chefe.post(`/api/admin/times/${chave}/logo/claro`, png());

  beforeEach(async () => {
    s = await subir();
    chefe = await s.instalar();
    jogadora = await s.pessoa(chefe, 'jogadora');
    planilha = await s.planilha(chefe);
    await planilha.mandar(comPacker);
    return () => s.parar();
  });

  it('Packer vira For Fun para todos, na hora, e a planilha continua dizendo Packer', async () => {
    const antes = await dadosDe(jogadora);
    expect(await chefe.get('/api/logos')).toMatchObject({ corpo: { versao: '', logos: {} } });
    expect((await renomear(chefe, 'packer', '  For   Fun ')).status).toBe(200);
    for (const a of [chefe, jogadora]) {
      expect(await nomesDe(a)).toEqual({ packer: 'For Fun' });
      expect(await naSituacao(a)).toBe(await versaoDe(a));
    }
    expect(await versaoDe(jogadora)).not.toBe('');
    expect(await dadosDe(jogadora)).toBe(antes);
    expect(await times()).toContainEqual({ chave: 'packer', nome: 'Packer', nosDados: true, adicionado: false });
    expect(await registro()).toEqual([['mudou_nome_de_time', 'Dona Chefe', 'Packer', { para: 'For Fun' }]]);
  });

  it('a resposta nunca fica em cache, e a versão muda a cada troca: recarregar não traz o nome velho', async () => {
    const versoes = new Set<string>([await versaoDe(jogadora)]);
    for (const nome of ['For Fun', 'FOR FUN', '4Fun']) {
      await renomear(chefe, 'packer', nome);
      expect(await nomesDe(jogadora)).toEqual({ packer: nome });
      versoes.add(await versaoDe(jogadora));
    }
    expect(versoes.size).toBe(4);
    for (const caminho of ['/api/logos', '/api/dados/situacao']) expect((await jogadora.cru('GET', caminho)).headers.get('Cache-Control')).toContain('no-store');
    await restaurar(chefe, 'packer');
    expect(await versaoDe(jogadora)).toBe('');
  });

  it('só administrador troca e restaura, e só de dentro do site', async () => {
    const comissao = await s.pessoa(chefe, 'comissao');
    await chefe.post(`/api/admin/usuarios/${comissao.id}/staff`, {});
    await renomear(chefe, 'packer', 'For Fun');
    const fora = s.aparelho();
    for (const [a, status] of [[fora, 401], [jogadora, 403], [comissao, 403]] as const) {
      expect((await renomear(a, 'packer', 'Outro Nome')).status).toBe(status);
      expect((await restaurar(a, 'packer')).status).toBe(status);
      expect((await a.get('/api/admin/times')).status).toBe(status);
      expect((await a.get('/api/admin/registro')).status).toBe(status);
    }
    expect((await renomear(chefe, 'packer', 'Outro Nome', { Origin: 'https://outro.exemplo' })).status).toBe(403);
    expect(await nomesDe(chefe)).toEqual({ packer: 'For Fun' });
  });

  it('recusa vazio, só sinais, comprido demais e time que não existe', async () => {
    for (const nome of ['', '   ', '???', '\u200b', 'x'.repeat(41)]) expect((await renomear(chefe, 'packer', nome)).status, JSON.stringify(nome)).toBe(400);
    expect((await chefe.post('/api/admin/times/packer/nome', {})).status).toBe(400);
    expect((await renomear(chefe, 'naoexiste', 'Nome')).status).toBe(404);
    expect((await renomear(chefe, 'packer', 'x'.repeat(40))).status).toBe(200);
    expect((await renomear(chefe, 'packer', 'For\nFun')).status).toBe(200);
    expect(await nomesDe(chefe)).toEqual({ packer: 'For Fun' });
  });

  it('não deixa dois times com o mesmo nome: o da planilha, um apelido conhecido ou um nome já dado a outro', async () => {
    const recusa = async (chave: string, nome: string, time: string) => expect(await renomear(chefe, chave, nome), `${chave} -> ${nome}`).toMatchObject({ status: 409, corpo: { erro: 'nome_de_outro_time', time } });
    // o da planilha
    for (const nome of ['Araras FC', 'ARARAS fc', 'araras f.c.']) await recusa('packer', nome, 'Araras FC');
    // um apelido de outro, esteja ele na planilha ou não, e o time de base de um deles
    for (const nome of ['dz', 'DarkZero Esports', 'DarkZero AC']) await recusa('packer', nome, 'DarkZero');
    await recusa('packer', 'Team Liquid', 'liquid');
    for (const nome of ['For Fun', '4FUN', 'Packer']) await recusa('ararasfc', nome, 'Packer');
    // um nome já dado
    await renomear(chefe, 'packer', 'Tucanos');
    for (const nome of ['Tucanos', 'TUCANOS', 'tucanos.']) await recusa('ararasfc', nome, 'Packer');
    expect(await chefe.post('/api/admin/times', { nome: 'tucanos' })).toMatchObject({ status: 409, corpo: { erro: 'nome_de_outro_time', time: 'Packer' } });
    // o de outro que foi trocado continua sendo dele
    await recusa('ararasfc', 'packer', 'Packer');
    expect(await guardados()).toEqual([{ chave: 'packer', nome: 'Packer', exibido: 'Tucanos' }]);
    // devolvido, o nome fica livre
    await restaurar(chefe, 'packer');
    expect((await renomear(chefe, 'ararasfc', 'Tucanos')).status).toBe(200);
  });

  it('os apelidos do próprio time servem, e outro jeito de escrever o mesmo nome também', async () => {
    for (const nome of ['For Fun', '4Fun', 'PACKER', 'For Fun Esports']) {
      expect((await renomear(chefe, 'packer', nome)).status, nome).toBe(200);
      expect(await nomesDe(chefe)).toEqual({ packer: nome });
    }
  });

  it('restaurar, ou escrever o nome da planilha, apaga a linha em vez de gravar o nome igual', async () => {
    await renomear(chefe, 'packer', 'Packer');
    expect(await guardados()).toEqual([]);
    expect(await registro()).toEqual([]);
    await renomear(chefe, 'packer', 'For Fun');
    await restaurar(chefe, 'packer');
    expect(await guardados()).toEqual([]);
    await renomear(chefe, 'packer', 'For Fun');
    await renomear(chefe, 'packer', 'For Fun');
    await renomear(chefe, 'packer', ' Packer ');
    await restaurar(chefe, 'packer');
    expect(await guardados()).toEqual([]);
    expect(await nomesDe(jogadora)).toBeUndefined();
    expect((await registro()).map(([tipo]) => tipo)).toEqual(['restaurou_nome_de_time', 'mudou_nome_de_time', 'restaurou_nome_de_time', 'mudou_nome_de_time']);
  });

  it('DarkZero e DarkZero AC são trocados um sem o outro', async () => {
    await planilha.mandar(trocarNome('Araras FC', 'DarkZero AC', comPacker));
    await renomear(chefe, 'dz', 'DZ Gaming');
    expect(await nomesDe(jogadora)).toEqual({ dz: 'DZ Gaming' });
    expect(await renomear(chefe, 'dz-academy', 'DarkZero')).toMatchObject({ status: 409, corpo: { time: 'DarkZero' } });
    expect(await renomear(chefe, 'dz', 'DarkZero Academy')).toMatchObject({ status: 409, corpo: { time: 'DarkZero AC' } });
    expect((await renomear(chefe, 'dz-academy', 'DarkZero Academy')).status).toBe(200);
    expect(await nomesDe(jogadora)).toEqual({ dz: 'DZ Gaming', 'dz-academy': 'DarkZero Academy' });
  });

  it('a planilha manda de novo, com o time escrito de outro jeito ou sem ele, e o nome dado continua', async () => {
    await renomear(chefe, 'packer', 'For Fun');
    await planilha.mandar(trocarNome('Packer', 'PACKER', comPacker));
    expect(await nomesDe(jogadora)).toEqual({ packer: 'For Fun' });
    await planilha.mandar(inteira);
    // fora da planilha: quem joga não recebe mais, e o administrador acha na lista
    expect(await nomesDe(jogadora)).toBeUndefined();
    expect(await times()).toContainEqual({ chave: 'packer', nome: 'Packer', nosDados: false, adicionado: false });
    await planilha.mandar(comPacker);
    expect(await nomesDe(jogadora)).toEqual({ packer: 'For Fun' });
  });

  it('Player e Staff só recebem o nome de time que aparece nos dados deles, e a versão não conta do resto', async () => {
    const comissao = await s.pessoa(chefe, 'comissao');
    await chefe.post(`/api/admin/usuarios/${comissao.id}/staff`, {});
    await chefe.post('/api/admin/times', { nome: 'Time Secreto' });
    await renomear(chefe, 'timesecreto', 'Nome Secreto');
    for (const a of [jogadora, comissao]) {
      expect((await a.get('/api/logos')).corpo).toEqual({ versao: '', logos: {} });
      expect(await naSituacao(a)).toBe('');
    }
    await renomear(chefe, 'packer', 'For Fun');
    const versao = await versaoDe(jogadora);
    await renomear(chefe, 'timesecreto', 'Outro Segredo');
    for (const a of [jogadora, comissao]) {
      expect(await nomesDe(a)).toEqual({ packer: 'For Fun' });
      expect(await versaoDe(a)).toBe(versao);
    }
    for (const papel of ['player', 'staff']) for (const item of ITENS) await chefe.post('/api/admin/visao/esconder', { papel, item });
    for (const a of [jogadora, comissao]) {
      expect(await dadosDe(a)).not.toContain('Packer');
      expect((await a.get('/api/logos')).corpo).toEqual({ versao: '', logos: {} });
      expect(await naSituacao(a)).toBe('');
    }
    for (const papel of ['player', 'staff']) expect(await nomesDe(chefe, { 'X-Ver-Como': papel })).toBeUndefined();
    expect(Object.keys((await nomesDe(chefe))!)).toEqual(['packer', 'timesecreto']);
  });

  it('com qualquer tela à vista sozinha, só vem nome de time que está nos dados daquela conta', async () => {
    for (const [i, { chave }] of (await times()).entries()) expect((await renomear(chefe, chave, `Nome Novo ${i}`)).status).toBe(200);
    for (const item of ITENS) await chefe.post('/api/admin/visao/esconder', { papel: 'player', item });
    let comNome = 0;
    for (const item of ITENS) {
      await chefe.post('/api/admin/visao/mostrar', { papel: 'player', item });
      const { tabelas } = (await (await jogadora.cru('GET', '/api/dados')).json()) as Remessa;
      const aVista = new Set(Object.values(tabelas).flatMap((t) => t.linhas.flat()).map(chaveDoTime));
      const chaves = Object.keys((await nomesDe(jogadora)) ?? {});
      expect(chaves.filter((c) => !aVista.has(c)), item).toEqual([]);
      if (chaves.length) comNome++;
      await chefe.post('/api/admin/visao/esconder', { papel: 'player', item });
    }
    expect(comNome).toBeGreaterThan(5);
  });

  it('o nome do time principal não chega a quem só vê o de base', async () => {
    await planilha.mandar(trocarNome('Araras FC', 'Novato AC'));
    await chefe.post('/api/admin/times', { nome: 'Novato' });
    await renomear(chefe, 'novato', 'Nome Do Principal');
    expect((await jogadora.get('/api/logos')).corpo).toEqual({ versao: '', logos: {} });
  });

  describe('o time mudou de nome na planilha (Move Logo)', () => {
    const passar = (corpo: object) => chefe.post(`/api/admin/times/ararasfc/passar`, corpo);
    const semAraras = trocarNome('Araras FC', 'Tucanos', comPacker);

    it('o nome exibido vai com a logo', async () => {
      await porLogo('ararasfc');
      await renomear(chefe, 'ararasfc', 'Araras Azuis');
      await planilha.mandar(semAraras);
      expect((await passar({ para: 'tucanos' })).status).toBe(200);
      expect(await guardados()).toEqual([{ chave: 'tucanos', nome: 'Tucanos', exibido: 'Araras Azuis' }]);
      expect((await times()).some((t) => t.chave === 'ararasfc')).toBe(false);
    });

    it('com nome dos dois lados, avisa antes, sem mexer em nada, e faz o que foi escolhido', async () => {
      await porLogo('ararasfc');
      await renomear(chefe, 'ararasfc', 'Araras Azuis');
      await planilha.mandar(semAraras);
      await renomear(chefe, 'tucanos', 'Tucanos Reais');
      const antes = await guardados();
      const logos = (await chefe.get<RespostaLogos>('/api/logos')).corpo;
      expect(await passar({ para: 'tucanos' })).toMatchObject({ status: 409, corpo: { erro: 'ja_tem_nome' } });
      expect((await passar({ para: 'tucanos', nome: 'outro' })).status).toBe(400);
      expect(await guardados()).toEqual(antes);
      expect((await chefe.get<RespostaLogos>('/api/logos')).corpo).toEqual(logos);
      expect((await passar({ para: 'tucanos', nome: 'manter' })).status).toBe(200);
      expect(await guardados()).toEqual([{ chave: 'tucanos', nome: 'Tucanos', exibido: 'Tucanos Reais' }]);
    });

    it('escolhendo trocar, fica o nome que veio', async () => {
      await porLogo('ararasfc');
      await renomear(chefe, 'ararasfc', 'Araras Azuis');
      await planilha.mandar(semAraras);
      await renomear(chefe, 'tucanos', 'Tucanos Reais');
      // outro administrador trocou o nome depois que a janela abriu
      for (const fica of [{}, { fica: 'Nome Antigo' }]) expect(await passar({ para: 'tucanos', nome: 'trocar', ...fica })).toMatchObject({ status: 409, corpo: { erro: 'ja_tem_nome' } });
      expect((await guardados()).length).toBe(2);
      expect((await passar({ para: 'tucanos', nome: 'trocar', fica: 'Tucanos Reais' })).status).toBe(200);
      expect(await guardados()).toEqual([{ chave: 'tucanos', nome: 'Tucanos', exibido: 'Araras Azuis' }]);
      expect((await registro())[0]).toEqual(['mudou_nome_de_time', 'Dona Chefe', 'Tucanos', { para: 'Araras Azuis' }]);
    });

    it('o nome que iria junto agora é de outro time da planilha: recusa, e nada muda', async () => {
      await porLogo('ararasfc');
      await renomear(chefe, 'ararasfc', 'Novos');
      await planilha.mandar(trocarNome('Jacare Team', 'Novos', semAraras));
      const antes = await guardados();
      expect(await passar({ para: 'tucanos' })).toMatchObject({ status: 409, corpo: { erro: 'nome_de_outro_time', time: 'Novos' } });
      expect(await guardados()).toEqual(antes);
      await restaurar(chefe, 'ararasfc');
      expect((await passar({ para: 'tucanos' })).status).toBe(200);
    });

    it('só a logo num time que já tem nome: o nome dele continua', async () => {
      await porLogo('ararasfc');
      await planilha.mandar(semAraras);
      await renomear(chefe, 'tucanos', 'Tucanos Reais');
      expect((await passar({ para: 'tucanos' })).status).toBe(200);
      expect(await guardados()).toEqual([{ chave: 'tucanos', nome: 'Tucanos', exibido: 'Tucanos Reais' }]);
    });

    it('sem logo, o nome passa sozinho; e se é o que a planilha agora usa, não sobra linha', async () => {
      await renomear(chefe, 'ararasfc', 'Tucanos');
      await porLogo('packer');
      await planilha.mandar(semAraras);
      expect((await passar({ para: 'packer' })).status).toBe(409);
      expect((await passar({ para: 'ararasfc' })).status).toBe(400);
      expect((await passar({ para: 'tucanos' })).status).toBe(200);
      expect(await guardados()).toEqual([]);
    });
  });

  it('apagar um time de fora da planilha leva o nome dele', async () => {
    await chefe.post('/api/admin/times', { nome: 'Novo' });
    await renomear(chefe, 'novo', 'Novissimo');
    expect((await chefe.post('/api/admin/times/novo/apagar', {})).status).toBe(200);
    expect(await guardados()).toEqual([]);
  });
});
