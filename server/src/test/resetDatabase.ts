import type { PrismaClient } from '../generated/prisma/client.js'

/** Empties the auth tables so each test starts from nothing. Order respects foreign keys. */
export async function resetDatabase(db: PrismaClient): Promise<void> {
  await db.session.deleteMany()
  await db.user.deleteMany()
}
