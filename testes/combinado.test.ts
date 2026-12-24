import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { chaveDoTitulo, faltando, linkSeguro, OBRIGATORIAS, OPCIONAIS } from '../shared/colunas';
import { CODIGOS_DE_ERRO, type NomeDaTabela, TABELAS, TIPOS_DE_EVENTO } from '../shared/contrato';
import { ERROS, EVENTOS } from '../shared/mensagens';
import { problemaDaSenha } from '../shared/senha';
import { inventar } from '../ferramentas/inventar.ts';

describe('o que servidor e telas combinam', () => {
  it('o CONTRATO.md lista as mesmas rotas que o servidor tem', () => {
    const ler = (arquivo: string) => readFileSync(new URL(`../${arquivo}`, import.meta.url), 'utf8');
    const noServidor = [...ler('servidor/rotas.ts').matchAll(/app\.(get|post)\('([^']+)'/g)].map((m) => `${m[1]!.toUpperCase()} ${m[2]}`);
    const noContrato = [...ler('CONTRATO.md').matchAll(/`(GET|POST) (\/api\/[^`? ]+)/g)].map((m) => `${m[1]} ${m[2]}`);
    expect(noServidor.length).toBeGreaterThan(20);
    expect([...new Set(noContrato)].sort()).toEqual(noServidor.sort());
  });

  it('todo erro e todo evento tem texto nas duas línguas', () => {
    for (const texto of [...Object.keys(CODIGOS_DE_ERRO).map((c) => ERROS[c as keyof typeof ERROS]), ...TIPOS_DE_EVENTO.map((t) => EVENTOS[t])]) {
      expect(texto.pt.length).toBeGreaterThan(3);
      expect(texto.en.length).toBeGreaterThan(3);
    }
  });

  it('acha as colunas pelos títulos de hoje e pelos antigos', () => {
    expect(chaveDoTitulo('OPK OR \nOPD')).toBe('opkoropd');
    expect(chaveDoTitulo(' Estratégia ')).toBe('estrategia');
    const { tabelas } = inventar({ mapas: 1 });
    const titulos = (t: NomeDaTabela) => tabelas[t].linhas[0]!;
    for (const t of TABELAS) expect([t, faltando(titulos(t), OBRIGATORIAS[t]), faltando(titulos(t), OPCIONAIS[t])]).toEqual([t, [], []]);
    const antigos = titulos('rounds').map((t) => (t === 'Player' ? 'Nome' : t));
    expect(faltando(antigos, OBRIGATORIAS.rounds)).toEqual([]);
    // os bans do adversário não valem pelos nossos
    expect(faltando(titulos('mapas').map((t) => (t === 'TIME BANS' ? '' : t)), OBRIGATORIAS.mapas)).toEqual(['(time) BANS']);
  });

  it('só vira link o que é https de verdade', () => {
    expect(linkSeguro('https://video.exemplo/watch?v=1&t=20s')).toBe('https://video.exemplo/watch?v=1&t=20s');
    for (const ruim of ['', 'Link', 'http://video.exemplo', 'javascript:alert(1)', ' https://a.b', 'https://a.b/"onx=1', 'https://eu:senha@a.b/', 'https://', 'data:text/html,x']) {
      expect([ruim, linkSeguro(ruim)]).toEqual([ruim, null]);
    }
  });

  it('as regras da senha', () => {
    for (const boa of ['girafa azul 42 nuvens', 'Tr0vao#verde9', 'ção é longa', 'xk29fmq0zd', 'mercado velho 7']) expect([boa, problemaDaSenha(boa, 'fulano', 'Fulano de Tal')]).toEqual([boa, null]);
    const ruins: [string, string][] = [
      ['nove12345', 'senha_curta'], ['a'.repeat(129), 'senha_longa'], ['aaaaaaaaaaaa', 'senha_comum'], ['1212121212', 'senha_comum'],
      ['0123456789', 'senha_comum'], ['qwertyuiop', 'senha_comum'], ['abcabcabcabc', 'senha_comum'], ['Password2031', 'senha_comum'],
      ['RainbowSix6', 'senha_comum'], ['minhasenha1', 'senha_comum'], ['marianinha1', 'senha_parecida'], ['Mariana@Souza', 'senha_parecida'],
    ];
    for (const [senha, problema] of ruins) expect([senha, problemaDaSenha(senha, 'marianinha', 'Mariana Souza')]).toEqual([senha, problema]);
  });
});
