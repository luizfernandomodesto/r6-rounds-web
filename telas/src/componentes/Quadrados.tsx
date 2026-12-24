import { useT } from '../nucleo/lingua';
import { mapas as T } from '../textos/mapas';

/** Um quadradinho por round, do mais antigo para o mais novo: ganho, perdido ou sem marca. */
export function Quadrados({ resultados }: { resultados: readonly ('W' | 'L' | 'T' | null)[] }) {
  const t = useT();
  const w = resultados.filter((r) => r === 'W').length;
  const l = resultados.filter((r) => r === 'L').length;
  return (
    <span className="quadrados" role="img" aria-label={t(T.porRound, { n: resultados.length, w, l })}>
      {resultados.map((r, i) => (
        <i key={i} className={r === 'W' ? 'w' : r === 'L' ? 'l' : undefined} />
      ))}
    </span>
  );
}
