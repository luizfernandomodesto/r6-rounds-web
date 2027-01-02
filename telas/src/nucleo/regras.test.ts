import { describe, expect, it } from 'vitest';
import { preencher, lacunas } from '../textos/tipos';
import { ErroDaApi, textoDoErro } from './api';
import { avisoDaPlanilha, diaEHora, diaNaLingua, PARADA_DEPOIS_DE, planilhaParou } from './atualizado';
import { arrumarLogin, problemaDoLogin, problemaDoNome } from './cadastro';
import { lerDataDigitada, mostrarData } from './datas';
import { TELAS } from '../../../shared/visao';
import { CAMINHO_DA_TELA, DESTINOS, semBarraNoFim, telaDoCaminho } from './destinos';
import { PARAR_DEPOIS_DE, proximaOlhada, RAPIDO_ATE } from './espera';
import { qualLingua } from './lingua';

describe('língua', () => {
  it('inglês é o padrão de todo mundo; português só para quem escolheu', () => {
    expect(qualLingua(null)).toBe('en');
    expect(qualLingua('xx')).toBe('en');
    expect(qualLingua('en')).toBe('en');
    expect(qualLingua('pt')).toBe('pt');
  });

});

describe('textos', () => {
  it('troca as lacunas e deixa à vista a que ficou sem valor', () => {
    expect(preencher('{n} mapas de {time}', { n: 3, time: 'Azul' })).toBe('3 mapas de Azul');
    expect(preencher('{n} mapas de {time}', { n: 3 })).toBe('3 mapas de {time}');
    expect(lacunas('{b} e {a} e {b}')).toEqual(['a', 'b']);
  });

  it('erro vira frase, nunca código; muitas tentativas diz quanto falta', () => {
    expect(textoDoErro(new ErroDaApi('rede'), 'pt')).toBe('Sem conexão');
    expect(textoDoErro(new ErroDaApi('login_ou_senha', 401), 'en')).not.toMatch(/_/);
    expect(textoDoErro(new ErroDaApi('muitas_tentativas', 429, { espera: 600 }), 'pt')).toMatch(/10 min/);
    expect(textoDoErro(new ErroDaApi('muitas_tentativas', 429, { espera: 20 }), 'en')).toMatch(/20 s/);
    expect(textoDoErro(new ErroDaApi('muitas_tentativas', 429), 'pt')).not.toMatch(/\d/);
  });
});

describe('destinos do menu', () => {
  it('são oito, na ordem do desenho', () => {
    expect(DESTINOS.map((d) => d.id)).toEqual(['inicio', 'mapas', 'strats', 'jogadores', 'vods', 'rounds', 'goals', 'partidas', 'stats']);
    expect(DESTINOS.map((d) => CAMINHO_DA_TELA[d.telas[0]!])).toEqual(['/', '/maps/all', '/strats', '/players', '/vods', '/rounds', '/goals', '/matches', '/stats']);
    // toda tela que se esconde está no menu, menos a de um round só, que se abre pelas listas
    expect(DESTINOS.flatMap((d) => d.telas).sort()).toEqual([...TELAS.keys()].filter((tela) => tela !== 'round').sort());
  });

  it('acha a tela pelo endereço, com filtro ou âncora', () => {
    expect(telaDoCaminho('/maps?mapa=Lair#x')).toBe('mapas');
    expect(telaDoCaminho('/maps/all/')).toBe('geral');
    expect(telaDoCaminho('/')).toBe('inicio');
    expect(telaDoCaminho('/people')).toBeNull();
  });

  it('com ou sem barra no fim é a mesma página', () => {
    expect(semBarraNoFim('/maps/')).toBe('/maps');
    expect(semBarraNoFim('/')).toBe('/');
    expect(semBarraNoFim('')).toBe('/');
  });
});

describe('quando os dados foram atualizados', () => {
  it('avisa só depois de uma hora sem notícia da planilha', () => {
    const agora = 1_900_000_000_000;
    expect(planilhaParou(null, agora)).toBe(false);
    expect(planilhaParou(agora - PARADA_DEPOIS_DE, agora)).toBe(false);
    expect(planilhaParou(agora - PARADA_DEPOIS_DE - 1, agora)).toBe(true);
  });

  it('o aviso do alto diz a verdade: segurada na hora, sem contato só sem contato', () => {
    const agora = 1_900_000_000_000;
    const minutos = (n: number) => agora - n * 60_000;
    const aviso = (conferida: number, contato: number, segurada = false, descartada = false) => avisoDaPlanilha({ contato: minutos(contato), segurada, descartada }, minutos(conferida), agora);
    expect(aviso(5, 5)).toBeNull();
    expect(aviso(5, 1, true)).toEqual({ tipo: 'segurada' });
    expect(aviso(300, 5, true)).toEqual({ tipo: 'segurada' });
    // ela fala, e nada do que manda entra (recusada): não é "sem contato"
    expect(aviso(300, 5)).toEqual({ tipo: 'sem_entrar', desde: minutos(300) });
    expect(aviso(300, 90)).toEqual({ tipo: 'sem_contato', desde: minutos(90) });
    // a que ele mesmo descartou não é um problema a avisar; ela parar de falar é
    expect(aviso(300, 5, false, true)).toBeNull();
    expect(aviso(300, 90, false, true)).toEqual({ tipo: 'sem_contato', desde: minutos(90) });
    expect(aviso(300, 5, true, true)).toEqual({ tipo: 'segurada' });
    // o administrador acabou de decidir, mas a planilha não fala há tempo
    expect(aviso(1, 90)).toEqual({ tipo: 'sem_contato', desde: minutos(90) });
    expect(avisoDaPlanilha(undefined, null, agora)).toBeNull();
    expect(avisoDaPlanilha(undefined, minutos(61), agora)).toEqual({ tipo: 'sem_contato', desde: minutos(61) });
  });

  it('mostra o dia como a planilha (mm/dd/yy) e a hora com dois dígitos', () => {
    const { dia, hora } = diaEHora(new Date(2031, 0, 5, 9, 7).getTime());
    expect(dia).toBe('01/05/31');
    expect(hora).toBe('09:07');
  });

  it('em português o alto da tela mostra dia/mês', () => {
    expect(diaNaLingua('01/05/31', 'pt')).toBe('05/01/31');
    expect(diaNaLingua('12/24/31', 'pt')).toBe('24/12/31');
    expect(diaNaLingua('12/24/31', 'en')).toBe('12/24/31');
    expect(diaNaLingua('', 'pt')).toBe('');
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

  it('lê só os números, com dois algarismos em cada parte', () => {
    expect(lerDataDigitada('010531')).toBe('2031-01-05');
    expect(lerDataDigitada('12312031')).toBe('2031-12-31');
    for (const torto of ['1531', '13131', '023031', '310131', '20310105', '1231203']) expect([torto, lerDataDigitada(torto)]).toEqual([torto, null]);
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
