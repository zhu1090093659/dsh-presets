// Published SDK packages exclude sourcemaps; do not load them during transform.
import { defineConfig } from 'vitest/config'

export default defineConfig({
  server: {
    sourcemapIgnoreList: () => true,
  },
  test: {
    include: ['tests/**/*.spec.{ts,tsx}'],
    pool: 'forks',
    environment: 'node',
    setupFiles: ['./vitest.setup.ts'],
    server: {
      deps: {
        // SDK browser bundles must be transformed by Vite instead of Node-externalized.
        inline: [/@deepseek-ai\//],
      },
    },
  },
})
