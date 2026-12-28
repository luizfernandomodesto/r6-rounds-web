/**
 * Escreve o CONTRATO.md: o que entra, cada função e um exemplo de saída, com dados INVENTADOS.
 * Rodar: npm run contrato. O teste test/contrato.test.ts reclama se o arquivo ficou velho.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as M from '../../src/index.ts';
import { gerar } from './gerador.ts';

export const ARQUIVO = fileURLToPath(new URL('../../CONTRATO.md', import.meta.url));

/** Só os primeiros de cada lista, para o exemplo caber na tela. */
function curto(x: unknown, max: number): unknown {
  if (Array.isArray(x)) {
    const l = x.slice(0, max).map((y) => curto(y, max));
    return x.length > max && typeof x[0] === 'object' ? [...l, `... mais ${x.length - max}`] : Array.isArray(x) && typeof x[0] !== 'object' ? x : l;
  }
  if (x !== null && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, curto(v, max)]));
  return typeof x === 'number' && !Number.isInteger(x) ? Math.round(x * 10_000) / 10_000 : x;
}

/** JSON com os objetos pequenos numa linha só. */
export function bonito(x: unknown, recuo = ''): string {
  const reto = JSON.stringify(x);
  if (reto === undefined) return 'undefined';
  if (x === null || typeof x !== 'object' || reto.length + recuo.length <= 130) {
    return reto.replace(/(?<=[^\\]"|[\]}\d el]),(?=["[{\d-]|null|true|false)/g, ', ').replace(/(?<=[a-zA-Z0-9]"):/g, ': ');
  }
  const dentro = `${recuo}  `;
  const itens = Array.isArray(x)
    ? x.map((y) => dentro + bonito(y, dentro))
    : Object.entries(x).map(([k, v]) => `${dentro}"${k}": ${bonito(v, dentro)}`);
  const [a, b] = Array.isArray(x) ? ['[', ']'] : ['{', '}'];
  return `${a}\n${itens.join(',\n')}\n${recuo}${b}`;
}

const bloco = (lingua: string, t: string): string => `\`\`\`${lingua}\n${t}\n\`\`\``;
const exemplo = (x: unknown, max = 1): string => bloco('json', bonito(curto(x, max)));

export function contrato(): string {
  const { abas } = gerar({ semente: 1, mapas: 24, comRelogio: 0.7 });
  const d = M.lerPlanilha(abas);
  const semHora = M.lerPlanilha(gerar({ semente: 1, mapas: 24 }).abas);
  const f = { inicio: '01/01/26', fim: '01/31/26' };
  const comMais = <T>(l: T[], quanto: (x: T) => number): T => [...l].sort((a, b) => quanto(b) - quanto(a))[0] as T;
  const h = M.painelHomepage(d, f);
  const b = M.painelBombStats(d, f);
  const mapaDoBomb = comMais(b.mapas, (m) => m.resumo.rounds.total);
  const i = M.painelIndividualStats(d, f);
  const s = M.painelStratsStats(d, { ...f, mapa: mapaDoBomb.mapa });
  const t = M.painelRoundTracker(d, f);
  const r = M.painelRelogio(d, f, 60);
  const vazio = M.painelRelogio(semHora, f, 60);

  return `# Contrato do motor dos números

Para quem faz as telas e para quem liga o motor no servidor. Gerado por \`npm run contrato\`; não editar à mão.
**Todos os nomes e números dos exemplos são inventados.** Onde aparece "... mais 9", a lista de verdade continua.

## Em duas linhas

${bloco('ts', `import { lerPlanilha, painelHomepage } from 'shared/painel/src/index.ts';

const dados = lerPlanilha(remessa.tabelas);          // uma vez, quando chegam dados novos (~0,1 s)
const painel = painelHomepage(dados, { inicio: '12/01/26', fim: '12/31/26' }); // a cada clique (1 a 5 ms)`)}

- Nada aqui usa DOM, rede ou relógio do computador: roda igual no navegador, no servidor e no Node.
- \`dados\` é JSON puro: dá para guardar, mandar e ler de volta.
- **Filtro vazio (\`{}\`) = tudo.** Nenhuma função dá erro por filtro estranho; no pior caso, devolve zeros.
- Para juntar ao site basta copiar \`src/\` (nenhuma dependência, ~12 KB comprimido). Os imports terminam em \`.ts\`: o
  \`tsconfig\` de quem usa precisa de \`"allowImportingTsExtensions": true\`.
- Porcentagens vêm de 0 a 1, sem arredondar. Para mostrar: \`formatarPct\`, \`formatarKD\`, \`formatarNumero\`.

## O que entra: \`lerPlanilha(abas)\`

\`abas\` é um objeto com as três tabelas. As chaves podem ser \`rounds\`, \`mapas\` e \`eventos\` ou os nomes das abas
("Dados das Taticas" ou "Round Data", "(Scrim) Homepage", "Kill Timings"). Cada tabela pode ser:

- a aba inteira: \`celula[][]\` (a linha dos títulos é achada sozinha, mesmo com painéis em cima dela); ou
- um pedaço: \`{ primeiraLinha: 50, linhas: celula[][] }\`, para os números de linha dos avisos baterem com a planilha.

Cada célula pode ser o texto que a planilha mostra ("12/01/26", "TRUE", "2:20") ou o valor de verdade (46357, true, 0.0972):
os dois jeitos dão os mesmos dados. Três cuidados para quem escreve o script do Google:

1. **Links:** onde a célula mostra "Link" com um endereço por trás, mandar o **endereço**. O texto "Link" vira link vazio.
2. **Clock e Post-plant:** mandar o texto mostrado. O valor cru do Google vem como uma data de 1899 e muda com o fuso.
3. Os títulos podem ter quebra de linha, estar em inglês ou português e em qualquer ordem. **Os jogadores saem dos títulos**
   ("Fulano Kills" é o jogador Fulano): entrou jogador novo na planilha, entrou no site.

### Os avisos

O que falta ou está estranho nunca derruba o site: vira um item em \`dados.avisos\`, com o texto pronto nas duas línguas.
\`nivel\`: \`erro\` (faltou coluna ou aba: algum painel fica errado), \`aviso\` (vale consertar na planilha), \`info\`.

${exemplo(d.avisos.filter((a) => ['placar-nao-confere', 'sem-tier', 'fora-do-vod'].includes(a.codigo)), 9)}

### Um round, um mapa e um evento já lidos

${bloco('json', bonito(d.rounds[3]))}

${bloco('json', bonito(d.mapas[2]))}

${bloco('json', bonito(d.eventos.find((e) => e.relogio !== null)))}

\`kills\`, \`mortes\`, \`objetivos\`, \`umContraX\` e \`operadores\` seguem a ordem de \`dados.jogadores\`; \`duelista\`, \`jogador\` e \`round\`
são posições (em \`dados.jogadores\` e em \`dados.rounds\`). \`kills: null\` = célula vazia; \`"?"\` = não deu para ver.

## Os filtros

${bloco('ts', `interface FiltroBase {
  inicio?: number | string;     // 46357, "2026-12-01", "12/01/26" ou "12/01/2026" (sempre mês/dia/ano)
  fim?: number | string;        // o dia do fim entra na conta
  porAdversario?: boolean;      // a caixinha "Specify Opponent": ligada, o tier é ignorado
  adversario?: string;          // vazio com a caixinha ligada = todos
  adversarios?: string[];       // mais de um ao mesmo tempo (a planilha só tem um); soma com o de cima
  tiers?: { 1: boolean | number; 2: boolean | number; 3: boolean | number }; // sem isto, os três ligados
}`)}

- \`<input type="date">\` já entrega "2026-12-01": pode passar direto. Data pela metade ("2026-1") vale como vazia.
- O número no tier é peso, e só a Homepage usa (0,5 = cada mapa conta meio). Nas outras telas, maior que 0 = ligado.
- "All" e vazio querem dizer "todos" em mapa, bomb, jogada e adversário.
- **Nas contas, round ou mapa sem tier só entra com \`porAdversario\` ligado**, como na planilha. As listas (Round Tracker, e a
  tabela de mapas e o Kill Timings enquanto \`tiers\` não vier) mostram todos.

Para montar as listas de escolha:

| Função | Devolve |
| --- | --- |
| \`periodoDosDados(dados)\` | \`${JSON.stringify(M.periodoDosDados(d))}\` (ou \`null\` se não há nada) |
| \`adversariosDoPeriodo(dados, { inicio, fim })\` | \`${JSON.stringify(M.adversariosDoPeriodo(d, f))}\`, do mais novo ao mais antigo |
| \`mapasEBombs(dados)\` | \`${JSON.stringify(M.mapasEBombs(d)[0])}\`, ... |
| \`stratsDisponiveis(dados, filtroDoTracker)\` | \`${JSON.stringify(M.stratsDisponiveis(d, f).slice(0, 4))}\`, ... |
| \`bombCurto("(Bank) CEO")\` | \`"${M.bombCurto('(Bank) CEO')}"\` |

### Igual à planilha ou certo?

\`painelHomepage\` e \`painelBombStats\` aceitam um terceiro argumento, \`{ igualPlanilha: false }\`. O padrão (ligado) repete a
planilha até nos poucos pontos em que ela conta errado; desligado, conta o certo. Hoje muda:

- **Homepage:** round cujo nome do time tem um espaço ou tab sobrando entra nos primeiros duelos do adversário; 0% de vitória
  mostra 100% de derrota (a planilha mostra 0%).
- **Bomb Stats:** o bomb "Customs" da Border é contado (na planilha dá sempre 0). Com o padrão ligado, a linha traz
  \`naoContados\`: quantos rounds existem e ficaram de fora.

Para a conta de \`%\` sobre rounds ainda sem W/L há um campo a mais: \`winPct\` é o da planilha (divide por todos) e
\`winPctDecididos\` divide só pelos que já têm W ou L.

## \`painelHomepage(dados, filtro)\`

Um item por mapa da lista da Homepage, os totais e os três gráficos. \`filtro.mapas\` (opcional) troca a lista de mapas.

${exemplo(h, 2)}

Os gráficos da planilha, com estes campos:

| Gráfico | Tipo | Campos |
| --- | --- | --- |
| Winrate by Map | colunas empilhadas até 100% | \`mapas[].winPct\`, \`drawPct\`, \`lossPct\` |
| ATK vs DEF by Map | colunas lado a lado | \`mapas[].atk.winPct\`, \`mapas[].def.winPct\` |
| Winrate Over Time (Weeks) | linha + colunas | \`semanas[].winPct\` (linha), \`semanas[].mapas\` (colunas); \`dia\` = a segunda-feira |

\`foraDaLista\` são mapas jogados que a Homepage não conta porque não estão na lista dela.

### \`tabelaDeMapas(dados, filtro)\` e \`roundsDeCadaMapa(dados)\`

A tabela de baixo: a lista de mapas jogados (o formato está acima, "um mapa"), do mais novo ao mais antigo. Aceita também
\`mapa\` e \`resultado: 'W' | 'L' | 'T'\`. Os bans vêm com a sigla do personagem em minúsculas; \`"-"\` e \`"?"\` ficam como estão.
\`roundsDeCadaMapa(dados)\` devolve, para cada item de \`dados.mapas\`, as posições dos rounds dele em \`dados.rounds\`
(ex.: \`${JSON.stringify(M.roundsDeCadaMapa(d)[2])}\`), para abrir um mapa e mostrar os rounds.

## \`painelBombStats(dados, filtro)\`

Um item por mapa, com os bombs na defesa e no ataque. \`objetivos\` = desativações na defesa, plants no ataque.

${exemplo({ mapas: [mapaDoBomb] }, 1)}

\`semBomb\`: rounds do mapa com o bomb vazio ou "?", que não caem em nenhuma linha.

## \`painelStratsStats(dados, { ...filtro, mapa, bomb })\`

\`mapa\` é obrigatório (sem ele, listas vazias). Já vem ordenado: bomb, depois as mais jogadas, depois o nome.

${exemplo(s, 1)}

## \`painelIndividualStats(dados, filtro)\`

\`total\` (todos os mapas) e um bloco por mapa, cada um com \`geral\`, \`def\` e \`atk\`. As médias (KPR, SRV, KOST) dividem por
\`roundsComKills\`, não por \`rounds\`. Round sem o lado preenchido só entra no \`geral\`, então \`def\` + \`atk\` pode dar menos.
O \`rating\` é o de \`rating.ts\` e o \`kost\` é contado round a round: nenhum dos dois é o da aba da planilha, que estima o KOST.
\`trocas\` só existe onde a Kill Timings tem o nome dos adversários: \`roundsComTrocas\` diz em quantos rounds, e a porcentagem de trocadas divide
por \`mortesSabidas\`, não por \`mortes\`.

${exemplo({ total: i.total, mapas: i.mapas }, 1)}

## \`painelRoundTracker(dados, filtro)\`

Filtros: datas, \`porAdversario\` + \`adversario\`, \`mapa\`, \`lado: 'atk' | 'def' | ''\`, \`bomb\`, \`strat\`. Não tem tier.
Do dia mais novo ao mais antigo. A lista pode ter alguns milhares de linhas: mostrar aos poucos.

${exemplo({ rounds: t.rounds.slice(0, 2) }, 2)}

## \`painelRelogio(dados, filtro, segundosPorFaixa = 30)\`

As contas do relógio das kills. Filtros: os de base, mais \`mapa\`, \`lado\` e \`bomb\`. **Primeiro olhar \`temHora\`:** se for
\`false\`, a planilha ainda não tem horas, e a tela diz isso em vez de mostrar zeros:

${bloco('json', bonito({ temHora: vazio.temHora, linhas: vazio.linhas, primeiroDuelo: vazio.primeiroDuelo }))}

Com horas (aqui, em faixas de 60 segundos):

${exemplo(r, 3)}

- As horas são segundos no relógio do round, que **anda para trás** (2:20 = 140): \`formatarRelogio(140)\` dá "2:20".
- Depois do plant o relógio some; essas kills ficam em \`depoisDoPlant\`, fora das faixas.
- \`primeiroDuelo\` só usa rounds em que todas as kills e mortes têm hora (\`rounds\`); os outros estão em \`incompletos\`.
- A aba só tem as nossas kills, as nossas mortes e os plants.

### \`tabelaKillTimings(dados, filtro)\`

A lista de linhas da aba (o formato está acima, "um evento"). Aceita também \`jogador\` e \`tipo: 'kill' | 'morte' | 'plant'\`.

## Para mostrar os números

| Chamada | Resultado |
| --- | --- |
| \`formatarDia(46357)\` | \`"${M.formatarDia(46357)}"\` |
| \`diaISO(46357)\` | \`"${M.diaISO(46357)}"\` (para \`<input type="date">\`) |
| \`formatarPct(2 / 3)\` / \`formatarPct(2 / 3, 2)\` | \`"${M.formatarPct(2 / 3)}"\` / \`"${M.formatarPct(2 / 3, 2)}"\` |
| \`formatarNumero(1.005, 2)\` | \`"${M.formatarNumero(1.005, 2)}"\` |
| \`formatarKD(9, 8)\` | \`"${M.formatarKD(9, 8)}"\` |
| \`formatarRelogio(140)\` | \`"${M.formatarRelogio(140)}"\` |

## Dados de mentira para as telas

${bloco('ts', `import { gerar } from 'shared/painel/fixtures/gerador/gerador.ts';

const { abas } = gerar({ semente: 1, mapas: 24, comRelogio: 0.7 }); // mesma semente = mesmos dados
const dados = lerPlanilha(abas);`)}

\`mapas\` (12 rounds cada), \`formato: 'texto' | 'valores'\`, \`titulos: 'ingles' | 'portugues'\`, \`comRelogio\` de 0 a 1 e
\`esquisitices\` (ligado = "?", "Not in the VOD", "Not Played", REMAKE, sem tier, sem mapa, placar que não bate...).
`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) writeFileSync(ARQUIVO, contrato());
