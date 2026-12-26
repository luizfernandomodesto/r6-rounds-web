import { defineConfig } from 'vitest/config';

// quem usa o site está atrás do horário de Greenwich, e a máquina dos testes costuma estar nele: aqui um dia trocado apareceria
process.env.TZ = 'America/New_York';

export default defineConfig({
  test: {
    include: ['testes/**/*.test.ts', 'shared/**/*.test.ts', 'telas/src/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // cada arquivo de teste sobe o próprio servidor; dois de cada vez para não pesar na máquina
    maxWorkers: 2,
  },
});
