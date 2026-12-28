import { describe, expect, it } from 'vitest';
import type { Goal } from '../../../../shared/goals';
import { abertos, atrasados, cartoesPorLinha, comecoDoTexto, diaDeHoje, diasQueFaltam, feitos, goalsDoInicio, ladoQueCobre, medidasQueCabem, montarQuadro, nomeDePlayer, noPrazo, pedacosDoTexto, placarDosGoals, quantoFalta, quemVePrivado, tamanhoEmPalavras, valeNoLado } from './contas';
import { nomeDoAnexo } from './envio';

let feitoAgora = 0;
const goal = (muda: Partial<Goal> = {}): Goal => ({
  id: `g${++feitoAgora}`,
  jogador: null,
  privado: false,
  lado: 'ambos',
  texto: 'x',
  prazo: null,
  progresso: 'novo',
  anexo: null,
  criadoEm: feitoAgora,
  criadoPor: 'Chefe',
  criadorPlayer: null,
  feitoEm: null,
  mexe: true,
  ...muda,
});
const HOJE = '2031-03-01';

describe('o prazo', () => {
  it('conta dias do calendário, passando de mês, de ano e de fevereiro', () => {
    expect(diasQueFaltam('2031-03-01', HOJE)).toBe(0);
    expect(diasQueFaltam('2031-02-28', HOJE)).toBe(-1);
    expect(diasQueFaltam('2032-03-01', HOJE)).toBe(366);
    expect(diasQueFaltam('2031-01-01', '2030-12-31')).toBe(1);
  });

  it('o dia que o relógio muda (horário de verão) ainda é um dia', () => {
    expect(diasQueFaltam('2031-03-10', '2031-03-09')).toBe(1);
    expect(diasQueFaltam('2031-11-03', '2031-11-02')).toBe(1);
  });

  it('hoje é o dia do aparelho, não o de Greenwich', () => {
    expect(diaDeHoje(new Date(2031, 0, 5, 23, 59))).toBe('2031-01-05');
    expect(diaDeHoje(new Date(2031, 10, 30, 0, 0))).toBe('2031-11-30');
  });

  it('diz atrasado, hoje, amanhã ou quantos dias', () => {
    const de = (prazo: string | null, progresso: Goal['progresso'] = 'novo') => quantoFalta({ prazo, progresso }, HOJE);
    expect(de('2031-02-28')).toEqual({ quando: 'passou' });
    expect(de(HOJE)).toEqual({ quando: 'hoje' });
    expect(de('2031-03-02', 'andando')).toEqual({ quando: 'amanha' });
    expect(de('2031-03-06')).toEqual({ quando: 'dias', dias: 5 });
  });

  it('sem prazo não há o que contar, e o que está feito nunca está atrasado', () => {
    expect(quantoFalta({ prazo: null, progresso: 'novo' }, HOJE)).toBeNull();
    expect(quantoFalta({ prazo: '2020-01-01', progresso: 'feito' }, HOJE)).toBeNull();
    const lista = [goal({ prazo: '2031-02-01' }), goal({ prazo: '2031-02-01', progresso: 'feito' }), goal({ prazo: HOJE }), goal()];
    expect(atrasados(lista, HOJE)).toEqual([lista[0]]);
  });
});

describe('quem vê o goal privado', () => {
  it('a Staff, o jogador e o Player que criou para ele, cada um uma vez', () => {
    expect(quemVePrivado('Trovao', null)).toEqual(['Staff', 'Trovao']);
    expect(quemVePrivado('Trovao', 'Zebrinha')).toEqual(['Staff', 'Trovao', 'Zebrinha']);
    expect(quemVePrivado('Trovao', 'TROVAO')).toEqual(['Staff', 'Trovao']);
  });

  it('quem está criando é dito pelo jogador da conta ou, sem jogador, pelo nome dela; Staff já está dita', () => {
    expect(nomeDePlayer({ papel: 'player', jogador: 'Zebrinha', nome: 'Bia' })).toBe('Zebrinha');
    expect(nomeDePlayer({ papel: 'player', jogador: null, nome: 'Bia' })).toBe('Bia');
    expect(nomeDePlayer({ papel: 'staff', jogador: null, nome: 'Bia' })).toBeNull();
    expect(nomeDePlayer({ papel: 'admin', jogador: 'Zebrinha', nome: 'Bia' })).toBeNull();
  });
});

describe('o "0 / 1" do jogador', () => {
  const de = (muda: Partial<Goal>) => goal({ jogador: 'Trovao', ...muda });

  it('um aberto no prazo é 0 de 1; feito, 1 de 1', () => {
    expect(placarDosGoals([de({ prazo: '2031-03-05' })], 'Trovao', HOJE)).toEqual({ feitos: 0, total: 1 });
    expect(placarDosGoals([de({ prazo: '2031-03-05', progresso: 'feito' })], 'Trovao', HOJE)).toEqual({ feitos: 1, total: 1 });
  });

  it('conta os sem prazo e os de hoje; o que passou do prazo sai, feito ou não', () => {
    const lista = [de({}), de({ progresso: 'feito' }), de({ prazo: HOJE, progresso: 'andando' }), de({ prazo: '2031-02-28' }), de({ prazo: '2031-02-28', progresso: 'feito' })];
    expect(noPrazo(lista, HOJE)).toEqual(lista.slice(0, 3));
    expect(placarDosGoals(lista, 'Trovao', HOJE)).toEqual({ feitos: 1, total: 3 });
  });

  it('só os dele: nem os do time, nem os dos outros; maiúscula no nome não muda', () => {
    const lista = [goal(), goal({ jogador: 'Pipoca' }), goal({ jogador: 'TROVAO' })];
    expect(placarDosGoals(lista, 'Trovao', HOJE)).toEqual({ feitos: 0, total: 1 });
    expect(placarDosGoals(lista, 'Cometa', HOJE)).toEqual({ feitos: 0, total: 0 });
  });
});

describe('o quadro da Home', () => {
  const lista = [
    goal({ id: 'time' }),
    goal({ id: 'dele', jogador: 'Trovao', prazo: '2031-03-04' }),
    goal({ id: 'outro', jogador: 'Pipoca', prazo: HOJE }),
    goal({ id: 'feito', jogador: 'Trovao', progresso: 'feito' }),
    goal({ id: 'passou', jogador: 'Trovao', prazo: '2031-02-01' }),
    goal({ id: 'passou-outro', jogador: 'Pipoca', prazo: '2031-02-01' }),
  ];
  const ids = (soDe: string | null) => goalsDoInicio(lista, soDe, HOJE).lista.map((g) => g.id);

  it('Staff vê os de todos, o prazo mais perto primeiro; feitos e vencidos não entram', () => {
    expect(ids(null)).toEqual(['outro', 'dele', 'time']);
    expect(goalsDoInicio(lista, null, HOJE).atrasados).toBe(2);
  });

  it('o jogador vê os dele e os do time; a conta sem jogador, só os do time', () => {
    expect(ids('trovao')).toEqual(['dele', 'time']);
    expect(goalsDoInicio(lista, 'trovao', HOJE).atrasados).toBe(1);
    expect(ids('')).toEqual(['time']);
    expect(goalsDoInicio(lista, '', HOJE).atrasados).toBe(0);
  });
});

describe('a ordem', () => {
  it('abertos: o prazo mais perto, depois os sem prazo; empate, o mais novo', () => {
    const lista = [
      goal({ id: 'sem-velho' }),
      goal({ id: 'longe', prazo: '2031-04-01' }),
      goal({ id: 'perto-velho', prazo: '2031-03-02' }),
      goal({ id: 'pronto', prazo: '2031-01-01', progresso: 'feito' }),
      goal({ id: 'perto-novo', prazo: '2031-03-02', progresso: 'andando' }),
      goal({ id: 'atrasado', prazo: '2030-12-31' }),
      goal({ id: 'sem-novo' }),
    ];
    expect(abertos(lista).map((g) => g.id)).toEqual(['atrasado', 'perto-novo', 'perto-velho', 'longe', 'sem-novo', 'sem-velho']);
  });

  it('feitos: o último a ficar pronto primeiro', () => {
    const lista = [goal({ id: 'a', progresso: 'feito', feitoEm: 10 }), goal({ id: 'b' }), goal({ id: 'c', progresso: 'feito', feitoEm: 30 }), goal({ id: 'd', progresso: 'feito', feitoEm: 20 })];
    expect(feitos(lista).map((g) => g.id)).toEqual(['c', 'd', 'a']);
  });
});

describe('o quadro', () => {
  const nomes = ['Ana', 'Bruno', 'Caio'];
  const lista = [goal({ id: 'time' }), goal({ id: 'bruno', jogador: 'Bruno' }), goal({ id: 'ana', jogador: 'ana ' }), goal({ id: 'fora', jogador: 'Saiu' }), goal({ id: 'fora2', jogador: 'saiu' })];
  const colunasDe = (q: ReturnType<typeof montarQuadro>) => q.colunas.map((c) => `${c.nome}: ${c.goals.map((g) => g.id).join(' ')}`);

  it('uma coluna por jogador, na ordem da planilha, e quem saiu dela no fim', () => {
    const q = montarQuadro({ goals: lista, nomes, meu: null, para: '' });
    expect(q.time?.map((g) => g.id)).toEqual(['time']);
    expect(colunasDe(q)).toEqual(['Ana: ana', 'Bruno: bruno', 'Caio: ', 'Saiu: fora fora2']);
  });

  it('o jogador da conta vem primeiro, também sem estar na planilha', () => {
    expect(montarQuadro({ goals: lista, nomes, meu: 'bruno', para: '' }).colunas.map((c) => c.nome)).toEqual(['Bruno', 'Ana', 'Caio', 'Saiu']);
    expect(montarQuadro({ goals: lista, nomes, meu: 'Saiu', para: '' }).colunas.map((c) => c.nome)).toEqual(['Saiu', 'Ana', 'Bruno', 'Caio']);
    expect(montarQuadro({ goals: lista, nomes, meu: 'Ninguém', para: '' }).colunas.map((c) => c.nome)).toEqual(['Ana', 'Bruno', 'Caio', 'Saiu']);
  });

  it('o filtro deixa só os marcados, e o time é um deles', () => {
    const so = (para: string) => montarQuadro({ goals: lista, nomes, meu: null, para });
    expect(so('time')).toEqual({ time: [lista[0]], colunas: [] });
    expect(so('Caio,Ana').time).toBeNull();
    expect(colunasDe(so('Caio,Ana'))).toEqual(['Ana: ana', 'Caio: ']);
  });

  it('nenhum goal some do quadro nem aparece duas vezes', () => {
    const q = montarQuadro({ goals: lista, nomes, meu: 'Ana', para: '' });
    expect([...(q.time ?? []), ...q.colunas.flatMap((c) => c.goals)].map((g) => g.id).sort()).toEqual(lista.map((g) => g.id).sort());
  });

  it('um goal dos dois lados vale no ataque e na defesa', () => {
    expect((['ambos', 'atk', 'def'] as const).filter((l) => valeNoLado(l, 'atk'))).toEqual(['ambos', 'atk']);
    expect((['ambos', 'atk', 'def'] as const).filter((l) => valeNoLado(l, 'def'))).toEqual(['ambos', 'def']);
    expect((['ambos', 'atk', 'def'] as const).filter((l) => valeNoLado(l, ''))).toHaveLength(3);
  });

  it('os cartões do time se dividem em linhas parecidas, no máximo cinco em cada', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(cartoesPorLinha)).toEqual([1, 2, 3, 4, 5, 3, 4, 4, 5, 5, 4, 4]);
  });
});

describe('link no texto', () => {
  const links = (texto: string) => pedacosDoTexto(texto).flatMap((p) => p.link ?? []);

  it('só o que começa com https:// vira link', () => {
    expect(links('ver https://exemplo.com/a?b=1#c hoje')).toEqual(['https://exemplo.com/a?b=1#c']);
    expect(links('http://exemplo.com javascript:alert(1) exemplo.com ftp://exemplo.com data:text/html,oi')).toEqual([]);
    expect(links('https:// e https://')).toEqual([]);
  });

  it('a pontuação da frase fica de fora do link', () => {
    expect(links('Ver https://exemplo.com/a. Depois https://exemplo.com/b, e (https://exemplo.com/c).')).toEqual(['https://exemplo.com/a', 'https://exemplo.com/b', 'https://exemplo.com/c']);
    expect(links('https://exemplo.com/Oregon_(mapa)')).toEqual(['https://exemplo.com/Oregon_(mapa)']);
  });

  it('juntos, os pedaços são o texto inteiro', () => {
    for (const texto of ['', 'sem link', 'https://exemplo.com', 'a https://exemplo.com/x. b "https://exemplo.com/y" c https://', 'linha 1\nhttps://exemplo.com\nlinha 3'])
      expect(pedacosDoTexto(texto).map((p) => p.texto).join('')).toBe(texto);
  });
});

describe('o nome dos botões de um goal', () => {
  it('é o começo do texto, numa linha e sem cortar palavra', () => {
    expect(comecoDoTexto(' Hold the\nfirst minute. ')).toBe('Hold the first minute.');
    expect(comecoDoTexto('Two drones alive at 1:00, every round, on every map')).toBe('Two drones alive at 1:00, every round,\u2026');
    expect(comecoDoTexto('a'.repeat(60))).toBe(`${'a'.repeat(40)}\u2026`);
  });
});

describe('o arquivo', () => {
  it('o tamanho em palavras', () => {
    expect([1, 1024, 320 * 1024, 1024 ** 2, 1.44 * 1024 ** 2, 15 * 1024 ** 2, 199.6 * 1024 ** 2].map(tamanhoEmPalavras)).toEqual(['1 KB', '1 KB', '320 KB', '1 MB', '1.4 MB', '15 MB', '200 MB']);
  });

  it('a imagem só diminui, sem mudar a proporção nem sumir', () => {
    expect(medidasQueCabem(4800, 2700, 2400)).toEqual({ largura: 2400, altura: 1350 });
    expect(medidasQueCabem(1000, 4000, 2400)).toEqual({ largura: 600, altura: 2400 });
    expect(medidasQueCabem(640, 360, 2400)).toEqual({ largura: 640, altura: 360 });
    expect(medidasQueCabem(9000, 1, 2400)).toEqual({ largura: 2400, altura: 1 });
  });

  it('a prévia enche a caixa dela, e a imagem pequena não cresce', () => {
    const caixa = { largura: 276, altura: 174 };
    const previa = (largura: number, altura: number) => medidasQueCabem(largura, altura, ladoQueCobre(largura, altura, caixa));
    for (const [largura, altura] of [[1080, 2340], [1920, 1080], [3000, 400]] as const) {
      const p = previa(largura, altura);
      expect([largura, p.largura >= caixa.largura && p.altura >= caixa.altura, p.largura === caixa.largura || p.altura === caixa.altura]).toEqual([largura, true, true]);
    }
    expect(previa(200, 100)).toEqual({ largura: 200, altura: 100 });
  });

  it('o nome é o que a pessoa deu e cabe no que o servidor guarda', () => {
    expect(nomeDoAnexo(' print.final.png ')).toBe('print.final.png');
    expect(nomeDoAnexo('  ')).toBe('file');
    const longo = nomeDoAnexo(`${'a'.repeat(300)}.pdf`);
    expect(longo).toHaveLength(120);
    expect(longo.endsWith('.pdf')).toBe(true);
  });
});
