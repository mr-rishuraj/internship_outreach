import { ConfigError, loadEnv } from './config/env.js'
import { createApp } from './app.js'
import { getGoogleConfig } from './integrations/google/config.js'
import { createGoogleGateway } from './integrations/google/oauth.js'
import { createPrismaClient } from './lib/prisma.js'
import { createLogger } from './utils/logger.js'

async function main(): Promise<void> {
  let env: ReturnType<typeof loadEnv>
  try {
    env = loadEnv()
  } catch (error) {
    // Logging is not set up yet, so write the configuration problem directly to stderr.
    console.error(error instanceof ConfigError ? error.message : error)
    process.exit(1)
  }

  const logger = createLogger(env)
  const db = createPrismaClient(env.DATABASE_URL)
  const googleConfig = getGoogleConfig(env)
  if (!googleConfig) logger.warn('Google sign-in is not configured; /auth/google/login will answer 503')

  const app = createApp({
    env,
    logger,
    db,
    google: googleConfig ? createGoogleGateway(googleConfig) : null,
  })

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'server listening')
  })

  // Stop accepting connections, let in-flight requests finish, close the database, then exit.
  // If that takes longer than 10 seconds, exit anyway.
  const shutdown = (signal: string) => {
    logger.info({ signal }, 'shutting down')
    server.close(async (error) => {
      if (error) {
        logger.error({ err: error }, 'error while closing server')
        process.exitCode = 1
      }
      await db.$disconnect()
      process.exit()
    })
    setTimeout(() => process.exit(1), 10_000).unref()
  }
  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
}

void main()
