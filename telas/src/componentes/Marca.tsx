import { useTema } from '../nucleo/tema';
import { MARCA } from '../planilha/nomes';

/** Só a logo do time, sem texto alternativo: vem sempre ao lado de um nome. No escuro, a mesma logo com a tinta preta em branco. */
export function LogoDa100T({ noBloco }: { noBloco?: boolean }) {
  const logo = useTema() === 'escuro' || noBloco ? '/marca/100t-escuro.webp' : '/marca/100t.webp';
  return <img className="marca" src={logo} width={54} height={43} alt="" />;
}

/** A logo do time e o nome do site. No celular e nas telas estreitas o nome quebra em duas linhas, sempre no mesmo lugar. */
export const Marca = () => (
  <>
    <LogoDa100T />
    <span className="marca-nome">
      <span>{MARCA.time}</span> <span>{MARCA.resto}</span>
    </span>
  </>
);
