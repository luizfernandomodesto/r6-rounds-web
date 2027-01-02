import { describe, expect, it } from 'vitest';
import { lerDia } from '../../../../shared/painel/src/index.ts';
import type { Stats } from '../../../../shared/stats.ts';
import { diasDe, escolherEventos, etapasDe, lerEventos, SO_INTERNACIONAIS } from './eventos';
import { imagemDaFonte, nomeDoBomb, nomeDoMapa } from './nomes';
import { buscaCom, lerEscolhas } from './useEscolhas';

const NA1 = 'north-america-league/stage-1';
const NA2 = 'north-america-league/stage-2';
const SA1 = 'south-america-league/stage-1';
const EWC = 'standalone/esports-world-cup';
const NOVO = 'liga-banana/stage-3';
const eventos = lerEventos([NOVO, NA2, EWC, SA1, NA1]);
const quais = (marcados: string[], p: { etapa?: string; inicio?: string; fim?: string } = {}) => escolherEventos(eventos, marcados, { etapa: '', inicio: '', fim: '', ...p }).map((e) => e.slug);

describe('os eventos', () => {
  it('ficam na ordem do ano, e o que não tem data vai para o fim', () => {
    expect(eventos.map((e) => e.slug)).toEqual([NA1, SA1, EWC, NA2, NOVO]);
    expect(eventos[0]).toMatchObject({ liga: 'North America League', nome: 'Stage 1', inteiro: 'North America League, Stage 1', etapa: 'stage-1' });
    expect(eventos[2]).toMatchObject({ liga: '', nome: 'Esports World Cup', curto: 'EWC', etapa: '' });
    expect(eventos[4]).toMatchObject({ liga: 'Liga Banana', dias: null });
    expect(etapasDe(eventos)).toEqual(['stage-1', 'stage-2', 'stage-3']);
  });

  it('toda data escrita é um dia que existe, e o evento acaba depois de começar', () => {
    const todos = ['asia-pacific-league-apac-n', 'asia-pacific-league-asia', 'asia-pacific-league-oce', 'cn-league', 'europe-mena-league', 'north-america-league', 'south-america-league'].flatMap((l) => ['kickoff', 'stage-1', 'stage-2'].map((e) => `${l}/${e}`));
    for (const e of lerEventos([...todos, EWC, 'standalone/osaka-major', 'standalone/salt-lake-city-major', 'standalone/six-invitational-2026'])) {
      expect(e.dias, e.slug).not.toBeNull();
      expect(e.dias![1], e.slug).toBeGreaterThan(e.dias![0]);
      expect(e.dias![1] - e.dias![0], e.slug).toBeLessThan(60);
    }
  });

  it('o período e os marcados valem juntos', () => {
    expect(quais([])).toHaveLength(5);
    expect(quais([], { etapa: 'stage-1' })).toEqual([NA1, SA1]);
    expect(quais([NA1, NA2], { etapa: 'stage-1' })).toEqual([NA1]);
    expect(quais([], { etapa: SO_INTERNACIONAIS })).toEqual([EWC]);
    expect(quais([NA1], { etapa: SO_INTERNACIONAIS })).toEqual([]);
  });

  it('entre datas, conta o evento que teve algum jogo nelas; sem data conhecida, ele fica de fora', () => {
    // a Stage 1 da NA acabou em 17/07 e a da SA em 22/07
    expect(quais([], { inicio: '2026-07-18', fim: '2026-08-04' })).toEqual([SA1, EWC]);
    expect(quais([], { inicio: '2026-07-17', fim: '2026-07-17' })).toEqual([NA1, SA1]);
    expect(quais([], { inicio: '2026-08-16' })).toEqual([NA2]);
    expect(quais([], { fim: '2026-01-01' })).toEqual([]);
  });

  it('o alto da tela escreve do primeiro ao último dia dos que contam', () => {
    expect(diasDe(eventos.filter((e) => e.slug === NA1 || e.slug === SA1))).toEqual([lerDia('2026-06-10'), lerDia('2026-07-22')]);
    expect(diasDe([eventos[4]!])).toEqual([]);
  });
});

describe('os nomes', () => {
  it('mapas e bombs', () => {
    expect(['bank', 'clubhouse', 'kafe-dostoyevsky', 'nighthaven-labs', 'theme-park'].map(nomeDoMapa)).toEqual(['Bank', 'Club', 'Kafe', 'Labs', 'Theme Park']);
    expect(nomeDoBomb('2F Executive Lounge, 2F CEO Office')).toEqual({ nome: 'Executive Lounge, CEO Office', andar: '2F' });
    expect(nomeDoBomb('1F Bar, 2F Sala')).toEqual({ nome: 'Bar, Sala', andar: '1F / 2F' });
    expect(nomeDoBomb('B Garage, B Storage')).toEqual({ nome: 'Garage, Storage', andar: 'B' });
    expect(nomeDoBomb('Bar')).toEqual({ nome: 'Bar', andar: '' });
  });

  it('a imagem vem na largura pedida', () => {
    expect(imagemDaFonte('https://x.test/a.png', 96)).toBe('https://x.test/a.png?imwidth=96');
    expect(imagemDaFonte('', 96)).toBe('');
  });
});

describe('as escolhas no endereço', () => {
  const stats = { meta: { mapas: ['bank', 'villa'], eventos: [NA1, EWC] }, times: { Azul: {} }, bombsites: { bank: { '2F': {} } }, jogadores: {}, operadores: {} } as unknown as Stats;
  const ler = (busca: string) => lerEscolhas(busca, stats);

  it('sem nada, conta tudo', () => {
    expect(ler('')).toMatchObject({ time: '', lado: '', marcados: '', recorte: { mapa: '', bomb: '', eventos: null } });
  });

  it('o que não existe nos dados vale como nada escolhido', () => {
    expect(ler('?stime=constructor&smapa=lua&sev=x/y&sper=natal&slado=meio&sde=ontem')).toMatchObject({ time: '', lado: '', marcados: '', periodo: { etapa: '', inicio: '', fim: '' }, recorte: { mapa: '', eventos: null } });
    expect(ler('?sbomb=2F').recorte.bomb).toBe('');
    // sem torneio internacional nos dados, o link guardado de "International Events" não derruba a tela
    expect(lerEscolhas('?sper=internacionais', { ...stats, meta: { ...stats.meta, eventos: [NA1] } })).toMatchObject({ periodo: { etapa: '' }, recorte: { eventos: null } });
    expect(ler('?sper=internacionais').periodo.etapa).toBe(SO_INTERNACIONAIS);
    expect(ler('?smapa=bank&sbomb=2F').recorte.bomb).toBe('2F');
  });

  it('a etapa e as datas não valem juntas, e um evento só conta no que foi escolhido', () => {
    expect(ler('?sper=stage-1&sde=2026-01-01')).toMatchObject({ periodo: { etapa: 'stage-1', inicio: '' }, recorte: { eventos: new Set([NA1]) } });
    expect(ler(`?sev=${EWC}`).recorte.eventos).toEqual(new Set([EWC]));
  });

  it('trocar o mapa tira o bomb; o resto do endereço fica', () => {
    expect(buscaCom('?p=30&smapa=bank&sbomb=2F', { mapa: 'villa' })).toBe('?p=30&smapa=villa');
    expect(buscaCom('?smapa=bank', { bomb: '2F' })).toBe('?smapa=bank&sbomb=2F');
    expect(buscaCom('?smapa=bank', { mapa: '' })).toBe('');
  });
});
