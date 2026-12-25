import { MARCA } from '../planilha/nomes';

/** Só a logo do time, sem texto alternativo: vem sempre ao lado de um nome. */
export const LogoDa100T = () => <img className="marca" src="/marca/100t.webp" width={54} height={43} alt="" />;

/** A logo do time e o nome do site. No celular e nas telas estreitas o nome quebra em duas linhas, sempre no mesmo lugar. */
export const Marca = () => (
  <>
    <LogoDa100T />
    <span className="marca-nome">
      <span>{MARCA.time}</span> <span>{MARCA.resto}</span>
    </span>
  </>
);
