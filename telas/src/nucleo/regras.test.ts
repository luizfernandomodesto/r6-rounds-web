import { describe, expect, it } from 'vitest';
import { preencher, lacunas } from '../textos/tipos';
import { abaDoCaminho, LISTA_DE_ABAS, semBarraNoFim } from './abas';
import { ErroDaApi, textoDoErro } from './api';
import { diaEHora, PARADA_DEPOIS_DE, planilhaParou } from './atualizado';
import { arrumarLogin, problemaDoLogin, problemaDoNome } from './cadastro';
import { lerDataDigitada, mostrarData } from './datas';
import { PARAR_DEPOIS_DE, proximaOlhada, RAPIDO_ATE } from './espera';
import { qualLingua } from './lingua';
import { qualTema } from './tema';

describe('língua e tema', () => {
  it('a escolha guardada ganha; sem escolha, português só para navegador em português', () => {
    expect(qualLingua('en', ['pt-BR'])).toBe('en');
    expect(qualLingua('pt', ['en-US'])).toBe('pt');
    expect(qualLingua(null, ['pt-BR', 'en'])).toBe('pt');
    expect(qualLingua(null, ['pt'])).toBe('pt');
    expect(qualLingua(null, ['en-US', 'pt-BR'])).toBe('en');
    expect(qualLingua(null, ['es-AR'])).toBe('en');
    expect(qualLingua('xx', [])).toBe('en');
  });

  it('o tema claro é o padrão', () => {
    expect(qualTema(null)).toBe('claro');
    expect(qualTema('qualquer')).toBe('claro');
    expect(qualTema('escuro')).toBe('escuro');
  });
});

describe('textos', () => {
  it('troca as lacunas e deixa à vista a que ficou sem valor', () => {
    expect(preencher('{n} mapas de {time}', { n: 3, time: 'Azul' })).toBe('3 mapas de Azul');
    expect(preencher('{n} mapas de {time}', { n: 3 })).toBe('3 mapas de {time}');
    expect(lacunas('{b} e {a} e {b}')).toEqual(['a', 'b']);
  });

  it('erro vira frase, nunca código; muitas tentativas diz quanto falta', () => {
    expect(textoDoErro(new ErroDaApi('rede'), 'pt')).toMatch(/internet/);
    expect(textoDoErro(new ErroDaApi('login_ou_senha', 401), 'en')).not.toMatch(/_/);
    expect(textoDoErro(new ErroDaApi('muitas_tentativas', 429, { espera: 600 }), 'pt')).toMatch(/10 min/);
    expect(textoDoErro(new ErroDaApi('muitas_tentativas', 429, { espera: 20 }), 'en')).toMatch(/20 s/);
    expect(textoDoErro(new ErroDaApi('muitas_tentativas', 429), 'pt')).not.toMatch(/\d/);
  });
});

describe('abas e endereços', () => {
  it('as sete abas da planilha, na ordem da planilha', () => {
    expect(LISTA_DE_ABAS.map((a) => a.nome)).toEqual(['Homepage', 'Bomb Stats', 'Strats Stats', 'Individual Stats', 'Round Tracker', 'Round Data', 'Kill Timings']);
  });

  it('acha a aba pelo caminho, com ou sem barra no fim', () => {
    expect(abaDoCaminho('/')).toBe('homepage');
    expect(abaDoCaminho('/round-tracker')).toBe('roundTracker');
    expect(abaDoCaminho('/round-tracker/')).toBe('roundTracker');
    expect(abaDoCaminho('/pessoas')).toBeNull();
    expect(abaDoCaminho('/nada')).toBeNull();
    expect(semBarraNoFim('/')).toBe('/');
  });
});

describe('quando os dados foram atualizados', () => {
  it('avisa só depois de uma hora sem notícia da planilha', () => {
    const agora = 1_900_000_000_000;
    expect(planilhaParou(null, agora)).toBe(false);
    expect(planilhaParou(agora - PARADA_DEPOIS_DE, agora)).toBe(false);
    expect(planilhaParou(agora - PARADA_DEPOIS_DE - 1, agora)).toBe(true);
  });

  it('mostra o dia como a planilha (mm/dd/yy) e a hora com dois dígitos', () => {
    const { dia, hora } = diaEHora(new Date(2031, 0, 5, 9, 7).getTime());
    expect(dia).toBe('01/05/31');
    expect(hora).toBe('09:07');
  });
});

describe('a data dos filtros', () => {
  it('mostra como a planilha', () => {
    expect(mostrarData('2031-01-05')).toBe('01/05/31');
    expect(mostrarData('')).toBe('');
  });

  it('lê mês/dia/ano com barra, traço ou ponto, com ou sem o século', () => {
    expect(lerDataDigitada('1/5/31')).toBe('2031-01-05');
    expect(lerDataDigitada('01/05/2031')).toBe('2031-01-05');
    expect(lerDataDigitada('12-31-31')).toBe('2031-12-31');
    expect(lerDataDigitada(' 12.31.31 ')).toBe('2031-12-31');
  });

  it('vazio tira o limite; o que não é data é recusado', () => {
    expect(lerDataDigitada('  ')).toBe('');
    expect(lerDataDigitada('31/12/31')).toBeNull(); // dia/mês trocados: não existe mês 31
    expect(lerDataDigitada('02/30/31')).toBeNull();
    expect(lerDataDigitada('amanhã')).toBeNull();
    expect(lerDataDigitada('2031-01-05')).toBeNull();
  });
});

describe('a página de espera', () => {
  it('olha rápido no começo, devagar depois, e para', () => {
    expect(proximaOlhada(0)).toBe(15_000);
    expect(proximaOlhada(RAPIDO_ATE - 1)).toBe(15_000);
    expect(proximaOlhada(RAPIDO_ATE)).toBe(60_000);
    expect(proximaOlhada(PARAR_DEPOIS_DE - 1)).toBe(60_000);
    expect(proximaOlhada(PARAR_DEPOIS_DE)).toBeNull();
  });
});

describe('criar conta', () => {
  it('o usuário vai em minúsculas e sem espaço nas pontas', () => {
    expect(arrumarLogin('  Fulano.Tal ')).toBe('fulano.tal');
    expect(problemaDoLogin('  Fulano.Tal ')).toBeNull();
  });

  it('recusa usuário curto, com espaço ou com acento, e nome curto ou comprido demais', () => {
    expect(problemaDoLogin('ab')).not.toBeNull();
    expect(problemaDoLogin('fulano de tal')).not.toBeNull();
    expect(problemaDoLogin('joão')).not.toBeNull();
    expect(problemaDoNome('A')).not.toBeNull();
    expect(problemaDoNome('Ana')).toBeNull();
    expect(problemaDoNome('x'.repeat(61))).not.toBeNull();
  });
});
