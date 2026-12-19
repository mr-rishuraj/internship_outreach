import { existsSync } from 'node:fs'
import { defineConfig } from 'vitest/config'

// Load .env here, so the test database URL is available to every test worker.
if (existsSync('.env')) process.loadEnvFile('.env')

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    globalSetup: ['./src/test/globalSetup.ts'],
    // Tests share one database, so run test files one after another.
    fileParallelism: false,
  },
})
