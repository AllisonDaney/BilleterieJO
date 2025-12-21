import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  test: {
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    
    include: ['tests/**/*.spec.ts'],
    
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.nuxt/**',
    ],
    
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      
      include: [
        'server/**/*.ts'
      ],
      
      exclude: [
        '**/*.config.ts',
        '**/*.spec.ts',
        '**/node_modules/**',
        '**/dist/**',
        '**/.nuxt/**',
        'components/**',
        'composables/**',
        'layouts/**',
        'pages/**',
        'plugins/**',
        'middleware/auth.global.ts',
        'stores/**',
        'app.vue',
        'server/database/seed/**',
        'server/middleware/**',
      ],
    },
  },
  
  resolve: {
    alias: {
      '~': fileURLToPath(new URL('./', import.meta.url)),
      '~~': fileURLToPath(new URL('./', import.meta.url)),
    },
  },
})