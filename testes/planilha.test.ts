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
const MINUTO = 60_000;
/**
 * O relógio do Google, uma passada a cada 10 minutos. "segundos": quanto demora a leitura, se a passada i ler ("lidas": quantas
 * vezes já leu). "caiu": o site não responde na passada i. Devolve quais passadas leram, o maior tempo que o site ficou sem
 * notícia e quanto o script gastou, os dois em minutos.
 */
function relogio(g: Google, passadas: number, segundos: (i: number, lidas: number) => number, caiu: (i: number) => boolean = () => false) {
  const inicio = g.agora;
  const noticias: number[] = [];
  const leram: number[] = [];
  let ligado = 0;
  let passada = 0;
  g.responder = (p) => {
    if (caiu(passada)) return 'caiu';
    if (p.caminho === '/api/envio/conferir') noticias.push(g.agora);
    return { codigo: 200, texto: '{"precisa":false,"situacao":"atual"}' };
  };
  for (let i = 0; i < passadas; i++) {
    g.agora = inicio + i * 10 * MINUTO;
    g.demora = segundos(i, leram.length) * 1000;
    passada = i;
    g.rodar('siteAutomatico');
    const gastou = g.agora - (inicio + i * 10 * MINUTO);
    if (gastou) leram.push(i);
    ligado += gastou;
  }
  g.agora = inicio + passadas * 10 * MINUTO;
  const silencios = [...noticias, g.agora].map((n, i) => n - (noticias[i - 1] ?? inicio));
  return { leram, silencio: Math.max(...silencios) / MINUTO, ligado: ligado / MINUTO };
}
const guardada = (g: Google) => JSON.parse(g.propriedades.get('site_ultima') ?? 'null') as { quando: number; certo: boolean; mensagem: string; falhas: number; duracoes: number[] } | null;
const mandou = (g: Google): Remessa => JSON.parse(gunzipSync(g.pedidos.at(-1)!.corpo).toString()) as Remessa;

describe('o script da planilha, sozinho', () => {
  const inteira = inventar({ mapas: 12 });
  const pequena = inventar({ mapas: 1 });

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
    // os pedaços, só das duas células sem link inteiro (a da fórmula e a sem nada) e da que tem dois; as fórmulas, uma vez
    expect(g.pedidas).toEqual({ getRuns: 3, getFormulas: 1 });
  });

  it('links: com o endereço na célula inteira, não faz as perguntas demoradas', () => {
    const g = configurado(planilha(pequena));
    g.responder = aceitar;
    g.rodar('siteAtualizarAgora');
    expect(mandou(g)).toEqual(enxuta(pequena));
    expect(g.pedidas).toEqual({ getRuns: 0, getFormulas: 0 });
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

  it('uma leitura lenta sozinha não cala a planilha: a noite em que isso aconteceu', () => {
    // das 22:10 às 01:50; a de 340 segundos é a das 23:10. Depois dela o script ficou quase 2 horas sem ler, sem avisar
    const segundos = [17.2, 33.6, 16.4, 15.2, 11.8, 21.4, 340.5];
    const g = configurado(planilha(pequena));
    const r = relogio(g, 23, (i) => segundos[i] ?? 16.4);
    expect(r.leram).toContain(7); // 23:20, a passada seguinte
    expect(r.leram).toHaveLength(23);
    expect(r.silencio).toBeLessThan(20);
    expect(guardada(g)!.duracoes).toEqual([16_400, 16_400, 16_400]);
  });

  it('lenta de 1 a 5 minutos, o dia inteiro: pausa, mas nunca fica 60 minutos sem notícia', () => {
    const dia = (segundos: number) => relogio(configurado(planilha(pequena)), 144, () => segundos);
    const normal = dia(20);
    expect([normal.leram.length, normal.ligado]).toEqual([144, 48]);
    for (const s of [28, 31, 45, 61, 90, 119, 125, 130, 180]) {
      const { silencio, ligado } = dia(s);
      expect([s, silencio < 57, ligado <= 90]).toEqual([s, true, true]); // 90: o que o Google dá por dia
    }
    // daqui para cima o teto da pausa ganha: a conta passa dos 90, como está escrito em sitePausa_
    const lenta = dia(200);
    expect(lenta.silencio).toBeLessThan(57);
    expect(lenta.ligado).toBeLessThan(101);
    expect(dia(350).silencio).toBeLessThan(57);
    // lenta e rápida misturadas: o pior é a rápida esperar o teto e a seguinte demorar o máximo
    expect(relogio(configurado(planilha(pequena)), 144, (i) => (i % 3 ? 350 : 5)).silencio).toBeLessThan(60);
  });

  it('falhou no meio de um período lento: tenta já na passada seguinte, sem somar a pausa', () => {
    const CORTADA = 999;
    const casos: [string, (i: number) => number, ((i: number) => boolean)?][] = [
      ['sempre lento, uma cortada', (i) => (i === 11 ? CORTADA : 200)],
      ['sempre lento, o site não respondeu uma vez', () => 200, (i) => i === 11],
      ['lenta, cortada, lenta', (i) => [200, CORTADA][i] ?? (i < 7 ? 340 : 16)],
      ['noite normal, duas cortadas seguidas', (i) => (i === 2 || i === 3 ? CORTADA : 20)],
    ];
    for (const [nome, segundos, caiu] of casos) {
      const { silencio } = relogio(configurado(planilha(pequena)), 40, segundos, caiu);
      expect([nome, silencio, silencio <= 60]).toEqual([nome, silencio, true]); // o site avisa quando PASSA de 60
    }
    // "Atualizar agora" que falha no meio da pausa também não deixa o site esperando
    const g = configurado(planilha(pequena));
    relogio(g, 2, () => 200);
    g.responder = () => 'caiu';
    g.rodar('siteAtualizarAgora');
    expect(relogio(g, 1, () => 200).leram).toEqual([0]);
  });

  it('lentas soltas o dia inteiro: a conta cabe nos 90 minutos que o Google dá por dia', () => {
    for (const lenta of [200, 340]) {
      for (const cada of [3, 4, 5, 7, 8, 10, 20]) {
        const { silencio, ligado } = relogio(configurado(planilha(pequena)), 144, (_, lidas) => (lidas % cada === cada - 1 ? lenta : 20));
        expect([lenta, cada, silencio < 60, ligado <= 80]).toEqual([lenta, cada, true, true]);
      }
    }
  });

  it('Situação: quanto demorou e, se está em pausa, até quando', () => {
    const g = configurado(planilha(pequena));
    g.relogios = [{ funcao: 'siteAutomatico', minutos: 10 }];
    g.agora = Date.UTC(2031, 0, 5, 22, 10);
    relogio(g, 1, () => 200);
    g.rodar('siteSituacao');
    expect(g.avisos.at(-1)).toContain('Última vez: 01/05/31 22:13\nNada mudou');
    expect(g.avisos.at(-1)).toContain('Demorou 200 segundos.');
    expect(g.avisos.at(-1)).not.toContain('Próxima'); // uma só não pausa
    relogio(g, 1, () => 200); // começou às 22:20
    g.rodar('siteSituacao');
    expect(g.avisos.at(-1)).toContain('Próxima: depois das 23:02 (a leitura está demorando).');
    g.relogios = [];
    g.rodar('siteSituacao');
    expect(g.avisos.at(-1)).not.toContain('Próxima');
  });

  it('Situação: diz quando o Google parou de chamar o script', () => {
    const g = configurado(planilha(pequena));
    g.relogios = [{ funcao: 'siteAutomatico', minutos: 10 }];
    const situacao = () => {
      g.rodar('siteSituacao');
      return g.avisos.at(-1)!;
    };
    relogio(g, 5, () => 200); // leu duas vezes e entrou em pausa até o minuto 52
    expect(situacao()).toContain('Próxima'); // em pausa, meia hora sem ler é o combinado
    g.agora += 5 * 60 * MINUTO;
    const parou = 'O Google parou de chamar o script desde então. Os 90 minutos que ele dá por dia podem ter acabado';
    expect(situacao()).toContain(parou);
    g.rodar('siteLigarOuDesligar'); // desligada, é assim mesmo
    expect(situacao()).not.toContain(parou);
    g.rodar('siteLigarOuDesligar'); // acabou de ligar: ainda não deu tempo de ninguém chamar
    expect(situacao()).not.toContain(parou);
    g.agora += 30 * MINUTO;
    expect(situacao()).toContain(parou);
    // no dia a dia ela nunca aparece
    relogio(g, 20, () => 20);
    expect(situacao()).not.toContain(parou);
  });

  it('o Google interrompeu no meio: vira falha com frase clara, e a 3ª seguida avisa por e-mail', () => {
    const g = configurado(planilha(pequena));
    const inicio = g.agora;
    const passada = (i: number) => {
      g.agora = inicio + i * 10 * MINUTO;
      g.rodar('siteAutomatico');
    };
    g.responder = aceitar;
    passada(0);
    const boa = guardada(g);
    g.demora = 10 * MINUTO;
    passada(1); // cortada: nada foi anotado, só ficou a marca
    expect(guardada(g)).toEqual(boa);
    g.rodar('siteSituacao'); // 6 minutos depois do começo: ainda não dá para saber
    expect(g.avisos.at(-1)).toContain('Está lendo a planilha agora');
    expect(guardada(g)).toEqual(boa);
    g.agora += 2 * MINUTO;
    g.rodar('siteSituacao');
    expect(g.avisos.at(-1)).toContain('A leitura não terminou: o Google corta aos 6 minutos, ou alguém cancelou.');
    expect(g.avisos.at(-1)).not.toContain('Demorou'); // ninguém sabe quanto
    expect(g.avisos.at(-1)).not.toContain('Está lendo');
    expect(guardada(g)).toMatchObject({ certo: false, falhas: 1, quando: inicio + 16 * MINUTO });
    passada(2); // lê de novo, e é cortada de novo
    passada(3); // idem: duas falhas ainda não pausam
    expect(guardada(g)).toMatchObject({ falhas: 2, duracoes: [0, 6 * MINUTO, 6 * MINUTO] });
    expect(() => passada(4)).toThrow(/^Site dos treinos: A leitura não terminou: .*\(falhou 3 vezes seguidas\)$/); // e entra em pausa
    expect(g.propriedades.has('site_comecou')).toBe(false);
    for (const i of [5, 6, 7]) passada(i); // já avisou: não repete a cada passada
    expect(guardada(g)!.falhas).toBe(3); // em pausa ninguém lê nem conta de novo
    g.demora = 20_000;
    passada(8);
    expect(guardada(g)).toMatchObject({ certo: true, falhas: 0 });
    expect(g.propriedades.has('site_comecou')).toBe(false);
  });

  it('leitura cortada não some quando outra começa logo depois', () => {
    const g = configurado(planilha(pequena));
    const inicio = g.agora;
    const em = (minutos: number, funcao: string, demora: number) => {
      g.agora = inicio + minutos * MINUTO;
      g.demora = demora;
      g.rodar(funcao);
    };
    g.responder = aceitar;
    em(0, 'siteAutomatico', 20_000);
    em(10, 'siteAutomatico', 10 * MINUTO); // cortada
    em(16.5, 'siteAtualizarAgora', 10 * MINUTO); // cortada também, antes de alguém anotar a primeira
    em(20, 'siteAutomatico', 10 * MINUTO); // o relógio encontra a marca com menos de 7 minutos, mas com a trava na mão
    expect(guardada(g)).toMatchObject({ falhas: 2, duracoes: [20_000, 6 * MINUTO, 6 * MINUTO] });
    em(30, 'siteSituacao', 0);
    expect(guardada(g)!.falhas).toBe(3);
    // só solta a trava depois de anotar: a leitura seguinte nunca confunde a que acabou com uma cortada
    let marca: boolean | null = null;
    g.aoSoltar = () => (marca = g.propriedades.has('site_comecou'));
    em(40, 'siteAtualizarAgora', 20_000);
    expect([marca, guardada(g)!.falhas]).toEqual([false, 0]);
  });

  it('enquanto outra leitura está andando, não inventa falha nem apaga a marca dela', () => {
    const g = configurado(planilha(pequena));
    g.ocupada = true;
    const marca = String(g.agora - 5 * MINUTO);
    g.propriedades.set('site_comecou', marca);
    g.rodar('siteAutomatico');
    g.rodar('siteAtualizarAgora');
    expect(g.avisos).toEqual([expect.stringContaining('já está falando com o site')]);
    expect([g.propriedades.get('site_comecou'), guardada(g)]).toEqual([marca, null]);
    // a de antes anota depois que a outra já começou: a marca que fica é a da outra
    g.rodar("(() => siteAnotar_({ certo: true, mensagem: '', comeco: 1, duracao: 1 }))");
    expect(g.propriedades.get('site_comecou')).toBe(marca);
  });

  it('código novo por cima do antigo: aproveita o que estava guardado e não pergunta nada', () => {
    for (const duracao of [340_507, 16_408]) {
      const g = configurado(planilha(pequena));
      g.relogios = [{ funcao: 'siteAutomatico', minutos: 10 }];
      g.responder = aceitar;
      g.propriedades.set('site_ultima', JSON.stringify({ quando: g.agora - 4 * MINUTO, certo: true, mensagem: 'Nada mudou', falhas: 0, duracao }));
      g.rodar('siteSituacao');
      expect(g.avisos.at(-1)).toContain(`Nada mudou\nDemorou ${Math.round(duracao / 1000)} segundos.`);
      expect(g.avisos.at(-1)).not.toContain('Próxima');
      g.demora = 200_000;
      g.rodar('siteAutomatico');
      expect(g.pedidos).toHaveLength(2);
      expect(guardada(g)!.duracoes).toEqual([duracao, 200_000]);
      expect(g.perguntas).toEqual([]);
      // com as duas demoradas, pausa; com uma só, não
      g.agora += 7 * MINUTO;
      g.rodar('siteAutomatico');
      expect(g.pedidos).toHaveLength(duracao > 200_000 ? 2 : 4);
    }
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
