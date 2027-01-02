/** A logo que a fonte das partidas oficiais usa para o time ou, sem ela, as iniciais. Decorativa: o nome vem sempre escrito ao lado. */
export function LogoOficial({ time, logos }: { time: string; logos: Readonly<Record<string, string>> | undefined }) {
  const logo = logos && Object.hasOwn(logos, time) ? logos[time] : undefined;
  return (
    <span className="po-logo" aria-hidden="true">
      {logo === undefined ? iniciaisDe(time) : <img src={logo} alt="" decoding="async" />}
    </span>
  );
}

/** "Os Pandas" -> "OP"; "Capivaras" -> "CA". */
function iniciaisDe(nome: string): string {
  const palavras = nome.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const letras = palavras.length > 1 ? palavras.slice(0, 2).map((p) => [...p][0]) : [...(palavras[0] ?? nome.trim())].slice(0, 2);
  return letras.join('').toUpperCase();
}
