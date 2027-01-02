/** Stats agregados inventados, no formato que ferramentas/scraper/parser.py monta. Para os testes e para o banco local. */
import type { Stats } from '../shared/stats.ts';

const MAPAS = ['bank', 'border', 'chalet'];
const EVENTOS = ['north-america-league/stage-1', 'standalone/osaka-major'];
const OPERADORES: [string, 'Attack' | 'Defense'][] = [['Ash', 'Attack'], ['Thermite', 'Attack'], ['Jäger', 'Defense'], ['Mute', 'Defense']];

/** Um número que parece sorteado, mas é sempre o mesmo para o mesmo lugar. */
const num = (min: number, max: number, ...onde: number[]): number => min + (onde.reduce((n, x, i) => (n * 31 + (x + 1) * (i + 7)) % 9973, 17) % (max - min + 1));
const porMapa = <T>(fazer: (m: number, e: number) => T) => Object.fromEntries(MAPAS.map((mapa, m) => [mapa, Object.fromEntries(EVENTOS.map((ev, e) => [ev, fazer(m, e)]))]));

export function inventarStats({ times = 12, porTime = 5 }: { times?: number; porTime?: number } = {}): Stats & Record<string, unknown> {
  const nomes = Array.from({ length: times }, (_, i) => `Time ${String.fromCharCode(65 + i)}`);
  return {
    meta: { coletado_em: '20310102_100000', processado_em: '20310102_100001', mapas: MAPAS, eventos: EVENTOS },
    times: Object.fromEntries(nomes.map((nome, i) => [nome, {
      logo: '',
      mapas: porMapa((m, e) => {
        const [atk_total, def_total] = [num(20, 40, i, m, e), num(20, 40, i, m, e, 1)];
        const [atk_wins, def_wins] = [num(5, 20, i, m, e, 2), num(5, 20, i, m, e, 3)];
        const maps = num(1, 6, i, m, e);
        const ganhos = num(0, maps, i, m, e, 4);
        return { atk_total, def_total, atk_wins, def_wins, maps, overtimes_won: ganhos, overtimes_lost: maps - ganhos, total_rounds: atk_total + def_total, total_wins: atk_wins + def_wins };
      }),
    }])),
    jogadores: Object.fromEntries(nomes.flatMap((time, i) => Array.from({ length: porTime }, (_, j) => [String(i * porTime + j), {
      nome: `Jogador ${i * porTime + j}`, time, logo: '',
      mapas: porMapa((m, e) => {
        const rounds = num(20, 60, i, j, m, e);
        const kills = num(10, 50, i, j, m, e);
        return { rounds, kills, deaths: num(10, 50, i, j, m, e, 1), opening_kills: num(0, 9, i, j, m, e), opening_deaths: num(0, 9, i, j, m, e, 1), headshots: Math.floor(kills / 2), gadget_kills: 1, kost_sum: rounds * 0.7, kost_weight: rounds, plants: num(0, 4, i, j, m), clutches: num(0, 2, i, j, e) };
      }),
    }]))),
    operadores: Object.fromEntries(OPERADORES.map(([nome, lado], i) => [nome, {
      picks: porMapa((m, e) => ({
        [lado]: { picks: num(30, 90, i, m, e), wins: num(10, 30, i, m, e) },
        por_time: Object.fromEntries(nomes.map((nome, k) => [nome, { [lado]: { picks: num(5, 12, i, m, e, k), wins: num(0, 5, i, m, e, k) } }])),
      })),
      bans: porMapa((m, e) => ({ total: num(0, 20, i, m, e), lado, por_time: Object.fromEntries(nomes.map((nome, k) => [nome, num(0, 2, i, m, e, k)])) })),
    }])),
    bombsites: Object.fromEntries(MAPAS.map((mapa, m) => [mapa, Object.fromEntries(['1F', '2F'].map((bomb, s) => [bomb, {
      global: Object.fromEntries(EVENTOS.map((ev, e) => [ev, { rounds: 100, atk_wins: num(30, 60, m, s, e), def_wins: 100 - num(30, 60, m, s, e) }])),
      por_time: Object.fromEntries(nomes.map((nome, i) => [nome, Object.fromEntries(EVENTOS.map((ev, e) => [ev, { Attack: { rounds: 10, wins: num(0, 10, i, m, s, e) }, Defense: { rounds: 6, wins: num(0, 6, i, m, s, e) } }]))])),
    }]))])),
  };
}
