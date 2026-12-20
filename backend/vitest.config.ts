import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [tsconfigPaths()],

  test: {
    globals: true,
    root: './',

    include: ['**/*.spec.ts'],

    coverage: {
      provider: 'v8',

      include: ['src/**/*.ts'],

      exclude: [
        'src/**/*.spec.ts',
        'src/generated/**',
        'src/main.ts',
         'src/**/*.module.ts',
      ],

      reporter: ['text', 'html'],
    },
  },
});