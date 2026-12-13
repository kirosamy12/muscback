import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals:     true,
    environment: 'node',
    setupFiles:  ['./tests/setup.ts'],
    coverage: {
      reporter:  ['text', 'json', 'html'],
      include:   ['src/**/*.ts'],
      exclude:   ['src/server.ts', 'src/types/**'],
    },
  },
})
