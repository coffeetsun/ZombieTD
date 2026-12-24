import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: { target: 'es2023' },
  test: { include: ['tests/unit/**/*.test.ts', 'tests/guards/**/*.test.ts'] },
});
