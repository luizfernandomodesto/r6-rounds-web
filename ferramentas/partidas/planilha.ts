/** A fonte às vezes publica o erro da planilha dela ("#N/A") no lugar de um nome ou de um número: não é dado nenhum. */
export const ERRO_DE_PLANILHA = /^\s*#(?:N\/A|REF!|VALUE!|NAME\?|DIV\/0!|NULL!|NUM!|ERROR!)\s*$/i;
