import { MARCA } from '../planilha/nomes';

/** A logo do time e o nome do site. No celular e nas telas estreitas o nome quebra em duas linhas, sempre no mesmo lugar. */
export const Marca = () => (
  <>
    <img className="marca" src="/marca/100t.webp" width={54} height={43} alt="" />
    <span className="marca-nome">
      <span>{MARCA.time}</span> <span>{MARCA.resto}</span>
    </span>
  </>
);
