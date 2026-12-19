import type { PrismaClient } from '../../generated/prisma/client.js'
import { NotFoundError, ValidationError } from '../../utils/errors.js'
import { jobInclude, type JobRow, type JobsRepository } from '../jobs/jobs.repository.js'
import { toJobDto, type JobDto } from '../jobs/jobs.service.js'
import { ALGORITHM_VERSION, scoreMatch, type CandidateForScoring, type JobForScoring, type MatchOutcome } from './scorer.js'

export interface MatchDto {
  score: number
  breakdown: MatchOutcome['breakdown']
  matchedSkills: string[]
  missingSkills: string[]
  explanation: string
  algorithmVersion: string
}

export interface RecommendationDto {
  job: JobDto
  match: MatchDto
}

/**
 * Matching: scores one resume against jobs. Scores are saved (MatchResult) and reused while the
 * job, the resume and the profile have not changed since they were computed.
 */
export function createMatchingService(deps: { db: PrismaClient; repo: JobsRepository }) {
  const { db } = deps

  async function loadResume(userId: string, resumeId: string) {
    const resume = await db.resume.findFirst({
      where: { id: resumeId, userId },
      include: { skills: { include: { skill: true } } },
    })
    if (!resume) throw new NotFoundError('Resume not found.')
    return resume
  }

  async function candidateFor(userId: string, resume: Awaited<ReturnType<typeof loadResume>>) {
    const profile = await db.profile.findUnique({ where: { userId } })
    const candidate: CandidateForScoring = {
      skillKeys: new Set(resume.skills.map((link) => link.skill.key)),
      skillNames: new Map(resume.skills.map((link) => [link.skill.key, link.skill.name])),
      preferredRoleTypes: profile?.preferredRoleTypes ?? [],
      remotePreference: (profile?.remotePreference ?? 'UNKNOWN') as CandidateForScoring['remotePreference'],
      location: profile?.location ?? '',
    }
    return { candidate, profileUpdatedAt: profile?.updatedAt ?? null }
  }

  function jobForScoring(job: JobRow): JobForScoring {
    return {
      roleType: job.roleType,
      remoteType: job.remoteType,
      location: job.location,
      experienceMinYears: job.experienceMinYears,
      skills: job.skills.map((link) => ({ key: link.skill.key, name: link.skill.name, weight: link.weight })),
    }
  }

  /** Returns the saved score when it is still current, otherwise computes and saves a new one. */
  async function matchFor(
    userId: string,
    job: JobRow,
    resume: Awaited<ReturnType<typeof loadResume>>,
    candidate: CandidateForScoring,
    profileUpdatedAt: Date | null,
  ): Promise<MatchDto> {
    const saved = await db.matchResult.findUnique({
      where: { resumeId_jobPostingId_algorithmVersion: { resumeId: resume.id, jobPostingId: job.id, algorithmVersion: ALGORITHM_VERSION } },
    })
    const newestInput = Math.max(
      job.updatedAt.getTime(),
      resume.updatedAt.getTime(),
      profileUpdatedAt?.getTime() ?? 0,
    )
    if (saved && saved.computedAt.getTime() >= newestInput) {
      return {
        score: saved.score,
        breakdown: saved.breakdown as MatchOutcome['breakdown'],
        matchedSkills: saved.matchedSkills,
        missingSkills: saved.missingSkills,
        explanation: explanationFrom(saved.matchedSkills, saved.missingSkills),
        algorithmVersion: saved.algorithmVersion,
      }
    }

    const outcome = scoreMatch(jobForScoring(job), candidate)
    const data = {
      score: outcome.score,
      breakdown: outcome.breakdown,
      matchedSkills: outcome.matchedSkills,
      missingSkills: outcome.missingSkills,
      computedAt: new Date(),
    }
    await db.matchResult.upsert({
      where: { resumeId_jobPostingId_algorithmVersion: { resumeId: resume.id, jobPostingId: job.id, algorithmVersion: ALGORITHM_VERSION } },
      create: { userId, resumeId: resume.id, jobPostingId: job.id, algorithmVersion: ALGORITHM_VERSION, ...data },
      update: data,
    })
    return { ...outcome }
  }

  return {
    async forJob(userId: string, jobId: string, resumeId: string): Promise<MatchDto> {
      const job = await deps.repo.findForUser(userId, jobId)
      if (!job) throw new NotFoundError('Job not found.')
      const resume = await loadResume(userId, resumeId)
      const { candidate, profileUpdatedAt } = await candidateFor(userId, resume)
      return matchFor(userId, job, resume, candidate, profileUpdatedAt)
    },

    /** Active jobs ranked by score for one resume (the primary resume when none is given). */
    async recommendations(userId: string, resumeId: string | undefined, limit: number): Promise<RecommendationDto[]> {
      const resume = resumeId
        ? await loadResume(userId, resumeId)
        : await db.resume.findFirst({
            where: { userId, isPrimary: true },
            include: { skills: { include: { skill: true } } },
          })
      if (!resume) throw new ValidationError([{ path: 'resumeId', message: 'Upload a resume first, or choose one.' }])

      const { candidate, profileUpdatedAt } = await candidateFor(userId, resume)
      const jobs = await db.jobPosting.findMany({
        where: { userId, status: 'ACTIVE' },
        include: jobInclude(userId),
      })
      const scored: RecommendationDto[] = []
      for (const job of jobs) {
        scored.push({ job: toJobDto(job), match: await matchFor(userId, job, resume, candidate, profileUpdatedAt) })
      }
      scored.sort((a, b) => b.match.score - a.match.score || a.job.title.localeCompare(b.job.title))
      return scored.slice(0, limit)
    },
  }
}

export type MatchingService = ReturnType<typeof createMatchingService>

function explanationFrom(matched: string[], missing: string[]): string {
  const total = matched.length + missing.length
  const coverage = total ? `${matched.length} of ${total} listed skills` : 'no skills listed for this job'
  return `Skill overlap: ${coverage}.${missing.length ? ` Missing: ${missing.join(', ')}.` : ''}`
}
