import type { FiltroBase } from '../../../shared/painel/src/index.ts';

/**
 * Os três filtros que todas as abas têm (adversário, tiers e datas). Ficam no endereço da página, então cada pessoa tem
 * os seus, o "voltar" funciona e um link mandado para outra pessoa abre com o mesmo recorte. Sem nada no endereço = tudo.
 *
 *   ?adv=1&nome=Capivaras&tiers=13&de=2031-01-05&ate=2031-02-01
 */
export interface FiltrosComuns {
  /** A caixinha "Specify opponent". Ligada, o tier não conta, como na planilha. */
  porAdversario: boolean;
  /** "" = All. */
  adversario: string;
  tiers: readonly [boolean, boolean, boolean];
  /** "2031-01-05" ou "" (sem limite). */
  inicio: string;
  fim: string;
}

export const SEM_FILTRO: FiltrosComuns = { porAdversario: false, adversario: '', tiers: [true, true, true], inicio: '', fim: '' };

/** Os nomes no endereço. Os filtros próprios de uma página usam outros nomes e não passam de uma aba para a outra. */
export const NOMES_COMUNS = ['adv', 'nome', 'tiers', 'de', 'ate'] as const;

const DIA = /^\d{4}-\d{2}-\d{2}$/;

function diaValido(texto: string | null): string {
  if (!texto || !DIA.test(texto)) return '';
  const data = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().startsWith(texto) ? texto : '';
}

export function lerFiltros(busca: string): FiltrosComuns {
  const p = new URLSearchParams(busca);
  const tiers = p.get('tiers');
  return {
    porAdversario: p.get('adv') === '1',
    adversario: (p.get('nome') ?? '').trim().slice(0, 100),
    tiers: tiers === null ? SEM_FILTRO.tiers : [tiers.includes('1'), tiers.includes('2'), tiers.includes('3')],
    inicio: diaValido(p.get('de')),
    fim: diaValido(p.get('ate')),
  };
}

/** Escreve os filtros comuns numa busca, sem mexer nos outros nomes que já estavam nela. O que é padrão não aparece. */
export function escreverFiltros(f: FiltrosComuns, busca = ''): string {
  const p = new URLSearchParams(busca);
  for (const nome of NOMES_COMUNS) p.delete(nome);
  if (f.porAdversario) p.set('adv', '1');
  if (f.adversario) p.set('nome', f.adversario);
  if (!f.tiers.every(Boolean)) p.set('tiers', f.tiers.map((ligado, i) => (ligado ? String(i + 1) : '')).join('') || '0');
  if (f.inicio) p.set('de', f.inicio);
  if (f.fim) p.set('ate', f.fim);
  const texto = p.toString();
  return texto ? `?${texto}` : '';
}

/** Só os filtros comuns de uma busca: é o que acompanha a pessoa quando ela troca de aba. */
export const soComuns = (busca: string): string => escreverFiltros(lerFiltros(busca));

export const temFiltro = (f: FiltrosComuns): boolean => escreverFiltros(f) !== '';

/** Do jeito que as contas pedem. */
export function paraAsContas(f: FiltrosComuns): FiltroBase {
  return {
    inicio: f.inicio,
    fim: f.fim,
    porAdversario: f.porAdversario,
    adversario: f.adversario,
    tiers: { 1: f.tiers[0], 2: f.tiers[1], 3: f.tiers[2] },
  };
}

/** Sem escolha de tier nem de adversário: as listas mostram tudo, até a linha que ainda está sem tier na planilha. */
export const semEscolhaDeTime = (f: FiltrosComuns): boolean => !f.porAdversario && f.tiers.every(Boolean);
