import { execFileSync } from 'node:child_process'

/**
 * Runs once before all tests: brings the test database up to date with the migrations.
 * Uses `migrate deploy`, which applies migrations and never creates new ones.
 */
export default function setup(): void {
  const url = process.env.DATABASE_URL_TEST
  if (!url) throw new Error('DATABASE_URL_TEST is not set. Add it to server/.env (see .env.example).')
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  })
}
