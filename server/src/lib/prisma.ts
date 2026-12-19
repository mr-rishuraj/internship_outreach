import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client.js'

/**
 * One shared database client for the whole server.
 * Prisma 7 connects through a "driver adapter": here, the pg (node-postgres) driver.
 * The connection string comes from DATABASE_URL, read in config/env.ts.
 */
export function createPrismaClient(connectionString: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) })
}
