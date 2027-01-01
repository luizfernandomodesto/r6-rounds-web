import { useT } from '../nucleo/lingua';
import type { Texto } from '../textos/tipos';
import { vods as V } from '../textos/vods';
import { classes } from './classes';
import { logoDoOperador } from './operadores';

type Lado = 'atk' | 'def';

/** O que a planilha escreve no lugar de um ban que não é personagem: "-" (vaga sem ban) e "?" (ninguém viu qual foi). */
const SINAIS: Readonly<Record<string, Texto>> = { '-': V.vagaSemBan, '?': V.banDesconhecido };

/** O nome para mostrar ou ler: a sigla, ou "No ban" e "Unknown ban". */
export function useNomeDoBan(): (ban: string) => string {
  const t = useT();
  return (ban) => (SINAIS[ban] ? t(SINAIS[ban]) : ban.toUpperCase());
}

/** O desenho de cada sinal: um círculo cortado e uma interrogação. */
export const TRACOS_DOS_SINAIS: Readonly<Record<string, string>> = {
  '-': 'M3.4 12a8.6 8.6 0 1 0 17.2 0a8.6 8.6 0 1 0-17.2 0M6 18 18 6',
  '?': 'M7.1 8.6C7.1 5.7 9.2 4 12.1 4c2.9 0 4.9 1.7 4.9 4.1 0 2.1-1.2 3.2-2.6 4.3-1.5 1.2-2.2 2-2.2 4M12.2 18.2v3.4',
};

/** A logo do operador; sigla que não tem logo fica com as letras. Decorativo: a sigla vem escrita ao lado, ou no `comDica`. */
export function LogoDoOperador({ operador, lado, comDica = false }: { operador: string; lado: Lado; comDica?: boolean }) {
  const nomeDo = useNomeDoBan();
  const dica = comDica ? nomeDo(operador) : undefined;
  if (SINAIS[operador]) {
    return (
      <span className="op-logo op-sinal" title={dica} aria-hidden="true">
        <svg viewBox="0 0 24 24" focusable="false">
          <path d={TRACOS_DOS_SINAIS[operador]} />
        </svg>
      </span>
    );
  }
  const logo = logoDoOperador(operador, lado);
  return logo ? (
    <img className="op-logo" src={logo} alt="" title={dica} aria-hidden={comDica || undefined} width={30} height={30} loading="lazy" decoding="async" />
  ) : (
    <span className={classes('op-ic', lado)} title={dica} aria-hidden="true">
      {operador.slice(0, 2).toUpperCase()}
    </span>
  );
}

/** A logo com a sigla do lado. */
export const Operador = ({ operador, lado }: { operador: string; lado: Lado }) => (
  <span className="operador">
    <LogoDoOperador operador={operador} lado={lado} />
    {useNomeDoBan()(operador)}
  </span>
);
