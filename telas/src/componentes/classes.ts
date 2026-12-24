/** Junta nomes de classe, pulando o que for falso. */
export const classes = (...nomes: (string | false | null | undefined)[]): string => nomes.filter(Boolean).join(' ');
