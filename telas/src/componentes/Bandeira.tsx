/** As bandeiras do botão de idioma, desenhadas aqui. Decorativas: a sigla vem escrita ao lado. */
const LISTRAS = [0, 2, 4, 6, 8, 10, 12];
const ESTRELAS = [0, 1, 2, 3, 4].flatMap((y) => (y % 2 ? [1, 2, 3, 4] : [0, 1, 2, 3, 4]).map((x) => [y % 2 ? x * 1.5 : x * 1.5 + 0.8, y * 1.35 + 0.8] as const));

const EstadosUnidos = () => (
  <>
    <path fill="#fff" d="M0 0h20v14H0z" />
    {LISTRAS.map((n) => (
      <path key={n} fill="#B22234" d={`M0 ${(n * 14) / 13}h20v${14 / 13}H0z`} />
    ))}
    <path fill="#3C3B6E" d={`M0 0h8.400v${(7 * 14) / 13}H0z`} />
    {ESTRELAS.map(([x, y]) => (
      <circle key={`${x}-${y}`} fill="#fff" cx={x + 0.4} cy={y + 0.2} r=".36" />
    ))}
  </>
);

const Brasil = () => (
  <>
    <path fill="#009739" d="M0 0h20v14H0z" />
    <path fill="#FEDD00" d="M10 1.3 18.5 7 10 12.7 1.5 7z" />
    <circle fill="#012169" cx="10" cy="7" r="3.3" />
    <path fill="none" stroke="#fff" strokeWidth=".8" d="M6.9 6.300c2.2-.3 4.7.4 6.2 1.9" />
  </>
);

export const Bandeira = ({ de }: { de: 'en' | 'pt' }) => (
  <svg className="bandeira" viewBox="0 0 20 14" aria-hidden="true" focusable="false">
    {de === 'en' ? <EstadosUnidos /> : <Brasil />}
  </svg>
);
