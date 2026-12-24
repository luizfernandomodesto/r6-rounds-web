import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ARQUIVO, contrato } from '../fixtures/gerador/contrato.ts';

it('o CONTRATO.md está em dia (senão: npm run contrato); os números dos exemplos ficam congelados aqui', () => {
  expect(readFileSync(ARQUIVO, 'utf8')).toBe(contrato());
});
