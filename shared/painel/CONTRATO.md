# Contrato do motor dos números

Para quem faz as telas e para quem liga o motor no servidor. Gerado por `npm run contrato`; não editar à mão.
**Todos os nomes e números dos exemplos são inventados.** Onde aparece "... mais 9", a lista de verdade continua.

## Em duas linhas

```ts
import { lerPlanilha, painelHomepage } from 'shared/painel/src/index.ts';

const dados = lerPlanilha(remessa.tabelas);          // uma vez, quando chegam dados novos (~0,1 s)
const painel = painelHomepage(dados, { inicio: '12/01/26', fim: '12/31/26' }); // a cada clique (1 a 5 ms)
```

- Nada aqui usa DOM, rede ou relógio do computador: roda igual no navegador, no servidor e no Node.
- `dados` é JSON puro: dá para guardar, mandar e ler de volta.
- **Filtro vazio (`{}`) = tudo.** Nenhuma função dá erro por filtro estranho; no pior caso, devolve zeros.
- Para juntar ao site basta copiar `src/` (nenhuma dependência, ~12 KB comprimido). Os imports terminam em `.ts`: o
  `tsconfig` de quem usa precisa de `"allowImportingTsExtensions": true`.
- Porcentagens vêm de 0 a 1, sem arredondar. Para mostrar: `formatarPct`, `formatarKD`, `formatarNumero`.

## O que entra: `lerPlanilha(abas)`

`abas` é um objeto com as três tabelas. As chaves podem ser `rounds`, `mapas` e `eventos` ou os nomes das abas
("Dados das Taticas" ou "Round Data", "(Scrim) Homepage", "Kill Timings"). Cada tabela pode ser:

- a aba inteira: `celula[][]` (a linha dos títulos é achada sozinha, mesmo com painéis em cima dela); ou
- um pedaço: `{ primeiraLinha: 50, linhas: celula[][] }`, para os números de linha dos avisos baterem com a planilha.

Cada célula pode ser o texto que a planilha mostra ("12/01/26", "TRUE", "2:20") ou o valor de verdade (46357, true, 0.0972):
os dois jeitos dão os mesmos dados. Três cuidados para quem escreve o script do Google:

1. **Links:** onde a célula mostra "Link" com um endereço por trás, mandar o **endereço**. O texto "Link" vira link vazio.
2. **Clock e Post-plant:** mandar o texto mostrado. O valor cru do Google vem como uma data de 1899 e muda com o fuso.
3. Os títulos podem ter quebra de linha, estar em inglês ou português e em qualquer ordem. **Os jogadores saem dos títulos**
   ("Fulano Kills" é o jogador Fulano): entrou jogador novo na planilha, entrou no site.

### Os avisos

O que falta ou está estranho nunca derruba o site: vira um item em `dados.avisos`, com o texto pronto nas duas línguas.
`nivel`: `erro` (faltou coluna ou aba: algum painel fica errado), `aviso` (vale consertar na planilha), `info`.

```json
[
  {
    "nivel": "aviso",
    "codigo": "sem-tier",
    "aba": "rounds",
    "texto": {
      "pt": "2 linhas sem tier: só contam no filtro por adversário.",
      "en": "2 rows have no tier and count only in the opponent filter."
    },
    "quantos": 2,
    "linhas": [59, 203]
  },
  {
    "nivel": "aviso",
    "codigo": "placar-nao-confere",
    "aba": "mapas",
    "texto": {"pt": "2 mapas em que o RESULT não é a soma de ATK e DEF.", "en": "2 maps where RESULT is not the sum of ATK and DEF."},
    "quantos": 2,
    "linhas": [51, 63]
  },
  {
    "nivel": "info",
    "codigo": "fora-do-vod",
    "aba": "rounds",
    "texto": {"pt": "4 rounds fora do vídeo.", "en": "4 rounds not in the VOD."},
    "quantos": 4,
    "linhas": [62, 63, 206, 207]
  }
]
```

### Um round, um mapa e um evento já lidos

```json
{
  "linha": 5,
  "dia": 46023,
  "adversario": "Lobos",
  "tier": 1,
  "mapa": "Border",
  "situacao": "normal",
  "numero": 4,
  "lado": "def",
  "bomb": "(Border) Armory",
  "strat": "",
  "resultado": "W",
  "wl": "W",
  "duelo": "OPD",
  "duelista": 0,
  "kills": [0, 1, 0, 0, 1],
  "mortes": [1, 0, 0, 0, 0],
  "objetivos": [0, 0, 0, 0, 0],
  "umContraX": [0, 0, 0, 0, 0],
  "operadores": ["", "", "", "", ""],
  "bans": {"nossos": ["gla", "hib", "twi"], "deles": ["ban", "smo", "kai"]},
  "url": "https://video.exemplo/1-0?t=240",
  "destaque": false
}
```

```json
{
  "linha": 53,
  "dia": 46037,
  "adversario": "Farol",
  "tier": 2,
  "mapa": "Lair",
  "atk": {"nos": 4, "eles": 2},
  "def": {"nos": 2, "eles": 3},
  "resultado": "W",
  "placarEscrito": "6x5",
  "placarConfere": true,
  "bansAtk": {"nossos": ["mir", "smo", "ban"], "deles": ["ace", "hib", "mon"]},
  "bansDef": {"nossos": ["sna", "hib", "mon"], "deles": ["mir", "ban", "smo"]},
  "link": ""
}
```

```json
{
  "linha": 2,
  "dia": 46023,
  "adversario": "Lobos",
  "mapa": "Border",
  "numero": 1,
  "lado": "def",
  "resultado": "W",
  "bomb": "(Border) Vents",
  "jogador": 0,
  "quem": "Brisa",
  "tipo": "kill",
  "relogio": 166,
  "posPlant": null,
  "url": "https://video.exemplo/1-0?t=60",
  "round": 0
}
```

`kills`, `mortes`, `objetivos`, `umContraX` e `operadores` seguem a ordem de `dados.jogadores`; `duelista`, `jogador` e `round`
são posições (em `dados.jogadores` e em `dados.rounds`). `kills: null` = célula vazia; `"?"` = não deu para ver.

## Os filtros

```ts
interface FiltroBase {
  inicio?: number | string;     // 46357, "2026-12-01", "12/01/26" ou "12/01/2026" (sempre mês/dia/ano)
  fim?: number | string;        // o dia do fim entra na conta
  porAdversario?: boolean;      // a caixinha "Specify Opponent": ligada, o tier é ignorado
  adversario?: string;          // vazio com a caixinha ligada = todos
  adversarios?: string[];       // mais de um ao mesmo tempo (a planilha só tem um); soma com o de cima
  tiers?: { 1: boolean | number; 2: boolean | number; 3: boolean | number }; // sem isto, os três ligados
}
```

- `<input type="date">` já entrega "2026-12-01": pode passar direto. Data pela metade ("2026-1") vale como vazia.
- O número no tier é peso, e só a Homepage usa (0,5 = cada mapa conta meio). Nas outras telas, maior que 0 = ligado.
- "All" e vazio querem dizer "todos" em mapa, bomb, jogada e adversário.
- **Nas contas, round ou mapa sem tier só entra com `porAdversario` ligado**, como na planilha. As listas (Round Tracker, e a
  tabela de mapas e o Kill Timings enquanto `tiers` não vier) mostram todos.

Para montar as listas de escolha:

| Função | Devolve |
| --- | --- |
| `periodoDosDados(dados)` | `{"inicio":46023,"fim":46037}` (ou `null` se não há nada) |
| `adversariosDoPeriodo(dados, { inicio, fim })` | `["Farol","Lobos","Girassol","Neblina","Os Vizinhos","Maré Alta"]`, do mais novo ao mais antigo |
| `mapasEBombs(dados)` | `{"nome":"Bank","naHomepage":true,"bombs":["(Bank) Basement","(Bank) Open Area","(Bank) Tellers","(Bank) CEO"]}`, ... |
| `stratsDisponiveis(dados, filtroDoTracker)` | `["Café Frio","Default","escada","Janela Dupla"]`, ... |
| `bombCurto("(Bank) CEO")` | `"CEO"` |

### Igual à planilha ou certo?

`painelHomepage` e `painelBombStats` aceitam um terceiro argumento, `{ igualPlanilha: false }`. O padrão (ligado) repete a
planilha até nos poucos pontos em que ela conta errado; desligado, conta o certo. Hoje muda:

- **Homepage:** round cujo nome do time tem um espaço ou tab sobrando entra nos primeiros duelos do adversário; 0% de vitória
  mostra 100% de derrota (a planilha mostra 0%).
- **Bomb Stats:** o bomb "Customs" da Border é contado (na planilha dá sempre 0). Com o padrão ligado, a linha traz
  `naoContados`: quantos rounds existem e ficaram de fora.

Para a conta de `%` sobre rounds ainda sem W/L há um campo a mais: `winPct` é o da planilha (divide por todos) e
`winPctDecididos` divide só pelos que já têm W ou L.

## `painelHomepage(dados, filtro)`

Um item por mapa da lista da Homepage, os totais e os três gráficos. `filtro.mapas` (opcional) troca a lista de mapas.

```json
{
  "mapas": [
    {
      "mapa": "Bank",
      "scrims": 2,
      "scrimsPct": 0.0909,
      "rounds": 22,
      "wins": 1,
      "winPct": 0.5,
      "losses": 1,
      "lossPct": 0.5,
      "draws": 0,
      "drawPct": 0,
      "def": {"w": 4, "l": 6, "winPct": 0.4},
      "atk": {"w": 8, "l": 4, "winPct": 0.6667},
      "duelos": {"geral": {"opk": 16, "opd": 5}, "atk": {"opk": 10, "opd": 1}, "def": {"opk": 6, "opd": 4}}
    },
    {
      "mapa": "Border",
      "scrims": 3,
      "scrimsPct": 0.1364,
      "rounds": 35,
      "wins": 0,
      "winPct": 0,
      "losses": 3,
      "lossPct": 1,
      "draws": 0,
      "drawPct": 0,
      "def": {"w": 8, "l": 9, "winPct": 0.4706},
      "atk": {"w": 6, "l": 12, "winPct": 0.3333},
      "duelos": {"geral": {"opk": 15, "opd": 7}, "atk": {"opk": 7, "opd": 4}, "def": {"opk": 8, "opd": 3}}
    },
    "... mais 7"
  ],
  "totais": {"wins": 9, "losses": 10, "draws": 3, "total": 22},
  "lados": {"defWin": 0.472, "defLoss": 0.528, "atkWin": 0.5303, "atkLoss": 0.4697},
  "semanas": [{"dia": 46020, "winPct": 0.5, "mapas": 6}, {"dia": 46027, "winPct": 0.4545, "mapas": 11}, "... mais 1"],
  "foraDaLista": [{"mapa": "Consulate", "scrims": 2}]
}
```

Os gráficos da planilha, com estes campos:

| Gráfico | Tipo | Campos |
| --- | --- | --- |
| Winrate by Map | colunas empilhadas até 100% | `mapas[].winPct`, `drawPct`, `lossPct` |
| ATK vs DEF by Map | colunas lado a lado | `mapas[].atk.winPct`, `mapas[].def.winPct` |
| Winrate Over Time (Weeks) | linha + colunas | `semanas[].winPct` (linha), `semanas[].mapas` (colunas); `dia` = a segunda-feira |

`foraDaLista` são mapas jogados que a Homepage não conta porque não estão na lista dela.

### `tabelaDeMapas(dados, filtro)` e `roundsDeCadaMapa(dados)`

A tabela de baixo: a lista de mapas jogados (o formato está acima, "um mapa"), do mais novo ao mais antigo. Aceita também
`mapa` e `resultado: 'W' | 'L' | 'T'`. Os bans vêm com a sigla do personagem em minúsculas; `"-"` e `"?"` ficam como estão.
`roundsDeCadaMapa(dados)` devolve, para cada item de `dados.mapas`, as posições dos rounds dele em `dados.rounds`
(ex.: `[252,253,254,255,256,257,258,259,260,261,262,263]`), para abrir um mapa e mostrar os rounds.

## `painelBombStats(dados, filtro)`

Um item por mapa, com os bombs na defesa e no ataque. `objetivos` = desativações na defesa, plants no ataque.

```json
{
  "mapas": [
    {
      "mapa": "Chalet",
      "def": [
        {
          "bomb": "(Chalet) Garage",
          "nome": "Garage",
          "rounds": 5,
          "w": 2,
          "l": 3,
          "winPct": 0.4,
          "winPctDecididos": 0.4,
          "roundsComKills": 5,
          "roundsComTrocas": 0,
          "jogadores": [
            {
              "jogador": "Brisa",
              "opk": 0,
              "opd": 0,
              "kills": 1,
              "mortes": 2,
              "umContraX": 0,
              "objetivos": 0,
              "rating": 0.8301,
              "kd": 0.5,
              "kpr": 0.2,
              "srv": 0.6,
              "kost": 0.6,
              "trocas": 0,
              "mortesSabidas": 0,
              "opkConversao": 0
            },
            "... mais 4"
          ],
          "geral": {"opk": 3, "opd": 2, "kills": 12, "mortes": 8, "umContraX": 0, "objetivos": 0, "kd": 1.5}
        },
        "... mais 3"
      ],
      "atk": [
        {
          "bomb": "(Chalet) Garage",
          "nome": "Garage",
          "rounds": 4,
          "w": 2,
          "l": 2,
          "winPct": 0.5,
          "winPctDecididos": 0.5,
          "roundsComKills": 4,
          "roundsComTrocas": 0,
          "jogadores": [
            {
              "jogador": "Brisa",
              "opk": 0,
              "opd": 1,
              "kills": 2,
              "mortes": 2,
              "umContraX": 0,
              "objetivos": 0,
              "rating": 1.155,
              "kd": 1,
              "kpr": 0.5,
              "srv": 0.5,
              "kost": 1,
              "trocas": 0,
              "mortesSabidas": 0,
              "opkConversao": 0
            },
            "... mais 4"
          ],
          "geral": {"opk": 1, "opd": 2, "kills": 10, "mortes": 5, "umContraX": 0, "objetivos": 3, "kd": 2}
        },
        "... mais 3"
      ],
      "resumo": {"scrims": 3, "wins": 0, "losses": 2, "draws": 1, "rounds": {"total": 36, "atk": 18, "def": 18}},
      "semBomb": {"atk": 0, "def": 0}
    }
  ]
}
```

`semBomb`: rounds do mapa com o bomb vazio ou "?", que não caem em nenhuma linha.

## `painelStratsStats(dados, { ...filtro, mapa, bomb })`

`mapa` é obrigatório (sem ele, listas vazias). Já vem ordenado: bomb, depois as mais jogadas, depois o nome.

```json
{
  "def": [
    {
      "bomb": "(Chalet) Garage",
      "strat": "Porta Azul",
      "vezes": 2,
      "w": 2,
      "l": 0,
      "winPct": 1,
      "lossPct": 0,
      "winPctDecididos": 1,
      "roundsComKills": 2,
      "roundsComTrocas": 0,
      "jogadores": [
        {
          "jogador": "Brisa",
          "opk": 0,
          "opd": 0,
          "kills": 1,
          "mortes": 0,
          "umContraX": 0,
          "objetivos": 0,
          "rating": 1.8141,
          "kd": 1,
          "kpr": 0.5,
          "srv": 1,
          "kost": 1,
          "trocas": 0,
          "mortesSabidas": 0,
          "opkConversao": 0
        },
        "... mais 4"
      ],
      "geral": {"opk": 1, "opd": 1, "kills": 6, "mortes": 1, "umContraX": 0, "objetivos": 0, "kd": 6}
    },
    "... mais 13"
  ],
  "atk": [
    {
      "bomb": "(Chalet) Garage",
      "strat": "Porta Azul",
      "vezes": 2,
      "w": 1,
      "l": 1,
      "winPct": 0.5,
      "lossPct": 0.5,
      "winPctDecididos": 0.5,
      "roundsComKills": 2,
      "roundsComTrocas": 0,
      "jogadores": [
        {
          "jogador": "Brisa",
          "opk": 0,
          "opd": 1,
          "kills": 1,
          "mortes": 1,
          "umContraX": 0,
          "objetivos": 0,
          "rating": 1.0793,
          "kd": 1,
          "kpr": 0.5,
          "srv": 0.5,
          "kost": 1,
          "trocas": 0,
          "mortesSabidas": 0,
          "opkConversao": 0
        },
        "... mais 4"
      ],
      "geral": {"opk": 0, "opd": 2, "kills": 5, "mortes": 4, "umContraX": 0, "objetivos": 2, "kd": 1.25}
    },
    "... mais 15"
  ],
  "semStrat": {"atk": 0, "def": 2}
}
```

## `painelIndividualStats(dados, filtro)`

`total` (todos os mapas) e um bloco por mapa, cada um com `geral`, `def` e `atk`. As médias (KPR, SRV, KOST) dividem por
`roundsComKills`, não por `rounds`. Round sem o lado preenchido só entra no `geral`, então `def` + `atk` pode dar menos.
O `rating` é o de `rating.ts` e o `kost` é contado round a round: nenhum dos dois é o da aba da planilha, que estima o KOST.
`trocas` só existe onde a Kill Timings tem o nome dos adversários: `roundsComTrocas` diz em quantos rounds, e a porcentagem de trocadas divide
por `mortesSabidas`, não por `mortes`.

```json
{
  "total": {
    "mapa": null,
    "geral": {
      "rounds": 256,
      "roundsComKills": 242,
      "roundsComTrocas": 0,
      "jogadores": [
        {
          "jogador": "Brisa",
          "opk": 18,
          "opd": 22,
          "kills": 107,
          "mortes": 78,
          "umContraX": 4,
          "objetivos": 16,
          "rating": 1.28,
          "kd": 1.3718,
          "kpr": 0.4421,
          "srv": 0.6777,
          "kost": 0.7851,
          "trocas": 0,
          "mortesSabidas": 0,
          "opkConversao": 0.6667
        },
        "... mais 4"
      ]
    },
    "def": {
      "rounds": 126,
      "roundsComKills": 118,
      "roundsComTrocas": 0,
      "jogadores": [
        {
          "jogador": "Brisa",
          "opk": 10,
          "opd": 18,
          "kills": 57,
          "mortes": 40,
          "umContraX": 4,
          "objetivos": 2,
          "rating": 1.272,
          "kd": 1.425,
          "kpr": 0.4831,
          "srv": 0.661,
          "kost": 0.7712,
          "trocas": 0,
          "mortesSabidas": 0,
          "opkConversao": 0.7
        },
        "... mais 4"
      ]
    },
    "atk": {
      "rounds": 130,
      "roundsComKills": 124,
      "roundsComTrocas": 0,
      "jogadores": [
        {
          "jogador": "Brisa",
          "opk": 8,
          "opd": 4,
          "kills": 50,
          "mortes": 38,
          "umContraX": 0,
          "objetivos": 14,
          "rating": 1.2875,
          "kd": 1.3158,
          "kpr": 0.4032,
          "srv": 0.6935,
          "kost": 0.7984,
          "trocas": 0,
          "mortesSabidas": 0,
          "opkConversao": 0.625
        },
        "... mais 4"
      ]
    }
  },
  "mapas": [
    {
      "mapa": "Bank",
      "geral": {
        "rounds": 22,
        "roundsComKills": 22,
        "roundsComTrocas": 0,
        "jogadores": [
          {
            "jogador": "Brisa",
            "opk": 2,
            "opd": 1,
            "kills": 14,
            "mortes": 7,
            "umContraX": 0,
            "objetivos": 1,
            "rating": 1.4786,
            "kd": 2,
            "kpr": 0.6364,
            "srv": 0.6818,
            "kost": 0.8182,
            "trocas": 0,
            "mortesSabidas": 0,
            "opkConversao": 0
          },
          "... mais 4"
        ]
      },
      "def": {
        "rounds": 10,
        "roundsComKills": 10,
        "roundsComTrocas": 0,
        "jogadores": [
          {
            "jogador": "Brisa",
            "opk": 1,
            "opd": 1,
            "kills": 6,
            "mortes": 3,
            "umContraX": 0,
            "objetivos": 1,
            "rating": 1.4414,
            "kd": 2,
            "kpr": 0.6,
            "srv": 0.7,
            "kost": 0.8,
            "trocas": 0,
            "mortesSabidas": 0,
            "opkConversao": 0
          },
          "... mais 4"
        ]
      },
      "atk": {
        "rounds": 12,
        "roundsComKills": 12,
        "roundsComTrocas": 0,
        "jogadores": [
          {
            "jogador": "Brisa",
            "opk": 1,
            "opd": 0,
            "kills": 8,
            "mortes": 4,
            "umContraX": 0,
            "objetivos": 0,
            "rating": 1.5096,
            "kd": 2,
            "kpr": 0.6667,
            "srv": 0.6667,
            "kost": 0.8333,
            "trocas": 0,
            "mortesSabidas": 0,
            "opkConversao": 0
          },
          "... mais 4"
        ]
      }
    },
    "... mais 9"
  ]
}
```

## `painelRoundTracker(dados, filtro)`

Filtros: datas, `porAdversario` + `adversario`, `mapa`, `lado: 'atk' | 'def' | ''`, `bomb`, `strat`. Não tem tier.
Do dia mais novo ao mais antigo. A lista pode ter alguns milhares de linhas: mostrar aos poucos.

```json
{
  "rounds": [
    {
      "linha": 254,
      "dia": 46037,
      "adversario": "Farol",
      "numero": 1,
      "mapa": "Lair",
      "situacao": "normal",
      "lado": "def",
      "bomb": "(Lair) Bunks",
      "strat": "Plano B",
      "wl": "REMAKE",
      "url": "https://video.exemplo/1-7?t=21060"
    },
    {
      "linha": 255,
      "dia": 46037,
      "adversario": "Farol",
      "numero": 2,
      "mapa": "Lair",
      "situacao": "normal",
      "lado": "def",
      "bomb": "(Lair) Basement",
      "strat": "Plano B",
      "wl": "W",
      "url": "https://video.exemplo/1-7?t=21120"
    }
  ]
}
```

## `painelRelogio(dados, filtro, segundosPorFaixa = 30)`

As contas do relógio das kills. Filtros: os de base, mais `mapa`, `lado` e `bomb`. **Primeiro olhar `temHora`:** se for
`false`, a planilha ainda não tem horas, e a tela diz isso em vez de mostrar zeros:

```json
{
  "temHora": false,
  "linhas": {"total": 1157, "comRelogio": 0, "depoisDoPlant": 0, "semHora": 1157},
  "primeiroDuelo": {
    "rounds": 0,
    "incompletos": 262,
    "relogio": {"quantos": 0, "media": null},
    "opk": {"quantos": 0, "media": null},
    "opd": {"quantos": 0, "media": null},
    "depoisDoPlant": 0
  }
}
```

Com horas (aqui, em faixas de 60 segundos):

```json
{
  "temHora": true,
  "linhas": {"total": 1157, "comRelogio": 826, "depoisDoPlant": 16, "semHora": 315},
  "roundsComHora": 199,
  "faixas": [
    {"de": 180, "ate": 121, "rotulo": "3:00 - 2:01"},
    {"de": 120, "ate": 61, "rotulo": "2:00 - 1:01"},
    {"de": 60, "ate": 0, "rotulo": "1:00 - 0:00"}
  ],
  "time": {
    "porFaixa": [{"kills": 193, "mortes": 122}, {"kills": 186, "mortes": 115}, {"kills": 102, "mortes": 69}],
    "antesDoPlant": {"kills": 481, "mortes": 306},
    "depoisDoPlant": {"kills": 8, "mortes": 8},
    "relogioDasKills": {"quantos": 481, "media": 104.5717},
    "relogioDasMortes": {"quantos": 306, "media": 105.0294}
  },
  "jogadores": [
    {
      "jogador": "Brisa",
      "porFaixa": [{"kills": 30, "mortes": 26}, {"kills": 29, "mortes": 26}, {"kills": 20, "mortes": 18}],
      "antesDoPlant": {"kills": 79, "mortes": 70},
      "depoisDoPlant": {"kills": 0, "mortes": 1},
      "relogioDasKills": {"quantos": 79, "media": 99.4304},
      "relogioDasMortes": {"quantos": 70, "media": 104.1429}
    },
    {
      "jogador": "LME",
      "porFaixa": [{"kills": 30, "mortes": 23}, {"kills": 52, "mortes": 23}, {"kills": 13, "mortes": 9}],
      "antesDoPlant": {"kills": 95, "mortes": 55},
      "depoisDoPlant": {"kills": 3, "mortes": 2},
      "relogioDasKills": {"quantos": 95, "media": 103.4421},
      "relogioDasMortes": {"quantos": 55, "media": 106.5818}
    },
    {
      "jogador": "Trovoada",
      "porFaixa": [{"kills": 38, "mortes": 26}, {"kills": 34, "mortes": 18}, {"kills": 22, "mortes": 16}],
      "antesDoPlant": {"kills": 94, "mortes": 60},
      "depoisDoPlant": {"kills": 1, "mortes": 2},
      "relogioDasKills": {"quantos": 94, "media": 103},
      "relogioDasMortes": {"quantos": 60, "media": 103.7833}
    },
    "... mais 2"
  ],
  "primeiroDuelo": {
    "rounds": 164,
    "incompletos": 98,
    "relogio": {"quantos": 164, "media": 163.2134},
    "opk": {"quantos": 96, "media": 162.8333},
    "opd": {"quantos": 68, "media": 163.75},
    "depoisDoPlant": 0
  },
  "plants": {"quantos": 39, "media": 44.9487}
}
```

- As horas são segundos no relógio do round, que **anda para trás** (2:20 = 140): `formatarRelogio(140)` dá "2:20".
- Depois do plant o relógio some; essas kills ficam em `depoisDoPlant`, fora das faixas.
- `primeiroDuelo` só usa rounds em que todas as kills e mortes têm hora (`rounds`); os outros estão em `incompletos`.
- A aba só tem as nossas kills, as nossas mortes e os plants.

### `tabelaKillTimings(dados, filtro)`

A lista de linhas da aba (o formato está acima, "um evento"). Aceita também `jogador` e `tipo: 'kill' | 'morte' | 'plant'`.

## Para mostrar os números

| Chamada | Resultado |
| --- | --- |
| `formatarDia(46357)` | `"12/01/26"` |
| `diaISO(46357)` | `"2026-12-01"` (para `<input type="date">`) |
| `formatarPct(2 / 3)` / `formatarPct(2 / 3, 2)` | `"66.7%"` / `"66.67%"` |
| `formatarNumero(1.005, 2)` | `"1.01"` |
| `formatarKD(9, 8)` | `"9 / 8 (1.13)"` |
| `formatarRelogio(140)` | `"2:20"` |

## Dados de mentira para as telas

```ts
import { gerar } from 'shared/painel/fixtures/gerador/gerador.ts';

const { abas } = gerar({ semente: 1, mapas: 24, comRelogio: 0.7 }); // mesma semente = mesmos dados
const dados = lerPlanilha(abas);
```

`mapas` (12 rounds cada), `formato: 'texto' | 'valores'`, `titulos: 'ingles' | 'portugues'`, `comRelogio` de 0 a 1 e
`esquisitices` (ligado = "?", "Not in the VOD", "Not Played", REMAKE, sem tier, sem mapa, placar que não bate...).
