import type { PrismaClient } from '../../generated/prisma/client.js'
import type { ProfileInput } from './profile.schema.js'

export interface ProfileDto extends ProfileInput {}

const EMPTY_PROFILE: ProfileDto = {
  headline: '',
  location: '',
  preferredRoleTypes: [],
  remotePreference: 'UNKNOWN',
  minStipendMonthly: null,
}

/** Profile for one user. A user who has never saved one gets the empty defaults. */
export function createProfileService(db: PrismaClient) {
  return {
    async get(userId: string): Promise<ProfileDto> {
      const profile = await db.profile.findUnique({ where: { userId } })
      if (!profile) return EMPTY_PROFILE
      return {
        headline: profile.headline,
        location: profile.location,
        preferredRoleTypes: profile.preferredRoleTypes as ProfileDto['preferredRoleTypes'],
        remotePreference: profile.remotePreference as ProfileDto['remotePreference'],
        minStipendMonthly: profile.minStipendMonthly,
      }
    },

    async save(userId: string, input: ProfileInput): Promise<ProfileDto> {
      await db.profile.upsert({
        where: { userId },
        create: { userId, ...input },
        update: input,
      })
      return input
    },
  }
}
