/** "Maria Souza" -> "MS"; "brisa" -> "BR". */
export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  const [primeira = '', segunda = ''] = partes;
  const letras = segunda ? [...primeira][0]! + [...segunda][0]! : [...primeira].slice(0, 2).join('');
  return letras.toUpperCase();
}

/** Uma das 5 cores de avatar, sempre a mesma para o mesmo nome. */
export function corDe(nome: string, indice?: number): number {
  if (indice !== undefined) return ((indice % 5) + 5) % 5;
  let h = 0;
  for (const c of nome) h = (h * 31 + c.codePointAt(0)!) % 997;
  return h % 5;
}
