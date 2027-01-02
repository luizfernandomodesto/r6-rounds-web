/** A logo de cada operador, em telas/public/operadores, pela sigla da planilha. Cada lado tem as suas (SEN é a Sens no ataque; o Sentry é SENT na planilha, e SEN na defesa também é ele). */
const ARQUIVOS: Readonly<Record<'atk' | 'def', Readonly<Record<string, string>>>> = {
  atk: {
    ace: 'ace', ama: 'amaru', ash: 'ash', bb: 'blackbeard', bli: 'blitz', bra: 'brava', buc: 'buck', cap: 'capitao', dei: 'deimos', dok: 'dokkaebi',
    fin: 'finka', flo: 'flores', fuz: 'fuze', gla: 'glaz', grid: 'gridlock', grim: 'grim', hib: 'hibana', ian: 'iana', iq: 'iq', jac: 'jackal',
    kal: 'kali', lio: 'lion', mav: 'maverick', mon: 'montagne', nok: 'nokk', nom: 'nomad', osa: 'osa', ram: 'ram', rau: 'rauora', sen: 'sens',
    sle: 'sledge', sna: 'snake', str: 'striker', tha: 'thatcher', the: 'thermite', twi: 'twitch', yin: 'ying', zer: 'zero', zof: 'zofia',
  },
  def: {
    ali: 'alibi', aru: 'aruni', aza: 'azami', ban: 'bandit', cas: 'castle', cav: 'caveira', cla: 'clash', den: 'denari', doc: 'doc', ech: 'echo',
    ela: 'ela', fen: 'fenrir', fro: 'frost', goy: 'goyo', jag: 'jager', kai: 'kaid', kap: 'kapkan', les: 'lesion', mae: 'maestro', mel: 'melusi',
    mir: 'mira', moz: 'mozzie', mut: 'mute', noo: 'noo', ory: 'oryx', pul: 'pulse', roo: 'rook', sen: 'sentry', sent: 'sentry', sko: 'skopos', smo: 'smoke',
    sol: 'solis', tac: 'tachanka', tho: 'thorn', thu: 'thunderbird', tub: 'tubarao', val: 'valkyrie', vig: 'vigil', wam: 'wamai', war: 'warden',
  },
};
const FORA_DO_SVG = new Set(['snake', 'noo', 'sentry']);

/** `lado` é o do operador (quem é banido no nosso ataque é defensor). null = sigla sem logo: a tela mostra as letras. */
export function logoDoOperador(sigla: string, lado: 'atk' | 'def'): string | null {
  const chave = sigla.trim().toLowerCase();
  // sigla trocada de lado na planilha: vale a do outro lado
  const nome = ARQUIVOS[lado][chave] ?? ARQUIVOS[lado === 'atk' ? 'def' : 'atk'][chave];
  return nome ? `/operadores/${nome}.${FORA_DO_SVG.has(nome) ? 'webp' : 'svg'}` : null;
}

export const SIGLAS = { atk: Object.keys(ARQUIVOS.atk), def: Object.keys(ARQUIVOS.def) } as const;

const NOME_PARA_ARQUIVO: Readonly<Record<string, string>> = {
  'capitão': 'capitao', 'jäger': 'jager', 'noor': 'noo', 'nøkk': 'nokk',
  'skopós': 'skopos', 'solid snake': 'snake', 'tubarão': 'tubarao',
};
const NOMES_COM_LOGO: ReadonlySet<string> = new Set(
  Object.values(ARQUIVOS.atk).concat(Object.values(ARQUIVOS.def)),
);

/** Logo do operador pelo nome completo (como vem do r6tv.online: "Valkyrie", "Jäger", etc.). */
export function logoDoOperadorPorNome(nome: string): string | null {
  const low = nome.toLowerCase();
  const arquivo = NOME_PARA_ARQUIVO[low] ?? low;
  if (!NOMES_COM_LOGO.has(arquivo)) return null;
  return `/operadores/${arquivo}.${FORA_DO_SVG.has(arquivo) ? 'webp' : 'svg'}`;
}
