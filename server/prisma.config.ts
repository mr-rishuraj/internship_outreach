import { existsSync } from 'node:fs'
import { defineConfig, env } from 'prisma/config'

// The Prisma CLI does not read .env by itself, so load it with Node's built-in loader.
// In production, variables come from the host's dashboard and no .env file exists.
if (existsSync('.env')) process.loadEnvFile('.env')

// Prisma CLI configuration (Prisma 7). The database URL is read from the environment.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
})
