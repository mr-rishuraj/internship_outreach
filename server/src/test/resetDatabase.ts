import type { PrismaClient } from '../generated/prisma/client.js'

/** Empties the auth tables so each test starts from nothing. Order respects foreign keys. */
export async function resetDatabase(db: PrismaClient): Promise<void> {
  // Deleting users cascades to sessions, profiles and resumes (and their projects and skill links).
  await db.user.deleteMany()
  await db.skill.deleteMany()
}
