import type { Logger } from 'pino'
import type { PrismaClient } from '../../generated/prisma/client.js'
import { normalizeCompanyName, websiteDomainOf } from '../companies/normalize.js'
import { normalizeDedupeKey } from '../jobs/dedupe.js'
import type { JobsRepository } from '../jobs/jobs.repository.js'
import { createAtsAdapterOrDefault } from './registry.js'
import { evaluateRole, evaluateStartup, extractSkills, inferRemoteType, inferRoleType } from './startupFilter.js'
import type { RunIngestionInput } from './ingestion.schema.js'
import {
  DEFAULT_FILTER_CONFIG,
  type AdapterId,
  type AdapterRunSummary,
  type IngestionFilterConfig,
  type JobAdapter,
} from './types.js'

export function createIngestionService(deps: {
  db: PrismaClient
  jobsRepo: JobsRepository
  logger: Logger
  adapters?: Record<AdapterId, JobAdapter>
}) {
  const { db, jobsRepo, logger } = deps
  const adapters = deps.adapters ?? createAtsAdapterOrDefault()

  return {
    listSources() {
      return db.jobSource.findMany({ orderBy: { createdAt: 'desc' } })
    },

    listRuns(limit: number) {
      return db.ingestionRun.findMany({
        take: limit,
        orderBy: { startedAt: 'desc' },
        include: { source: { select: { id: true, name: true, kind: true } } },
      })
    },

    async run(userId: string, input: RunIngestionInput): Promise<{ dryRun: boolean; results: AdapterRunSummary[] }> {
      const config: IngestionFilterConfig = {
        ...DEFAULT_FILTER_CONFIG,
        maxAgeYears: input.maxAgeYears,
        minTeamSize: input.minTeamSize,
        maxTeamSize: input.maxTeamSize,
        allowUnknownSize: input.allowUnknownSize,
        internshipsOnly: input.internshipsOnly,
        earlyCareerOnly: input.earlyCareerOnly,
        referenceYear: new Date().getFullYear(),
      }

      const results: AdapterRunSummary[] = []

      for (const adapterId of input.adapters) {
        const adapter = adapters[adapterId]
        const summary: AdapterRunSummary = {
          adapterId,
          sourceName: adapter.sourceName,
          runId: null,
          status: 'SUCCEEDED',
          fetched: 0,
          passedStartupFilter: 0,
          passedRoleFilter: 0,
          created: 0,
          updated: 0,
          skipped: 0,
          errorMessage: null,
        }

        let sourceId: string | null = null
        let runId: string | null = null

        if (!input.dryRun) {
          sourceId = await jobsRepo.ensureSource(adapter.sourceName, adapter.kind, {
            baseUrl: adapter.baseUrl,
            termsNote: adapter.termsNote,
          })
          const runRow = await db.ingestionRun.create({
            data: { sourceId, status: 'RUNNING' },
            select: { id: true },
          })
          runId = runRow.id
          summary.runId = runId
        }

        try {
          const candidates = await adapter.fetchCandidates(config)
          summary.fetched = candidates.length

          const accepted = []
          for (const candidate of candidates) {
            if (!evaluateStartup(candidate.startup, config).ok) continue
            summary.passedStartupFilter++

            const roleEval = evaluateRole(candidate, config)
            if (!roleEval.ok) continue
            summary.passedRoleFilter++

            const dedupeKey = normalizeDedupeKey({
              companyName: candidate.startup.name,
              title: candidate.title,
              location: candidate.location,
              applyUrl: candidate.applyUrl,
            })
            accepted.push({ candidate, employmentType: roleEval.employmentType, dedupeKey })
          }

          const existingKeys = new Set(
            (await jobsRepo.findByDedupeKeys(userId, [...new Set(accepted.map((a) => a.dedupeKey))])).map(
              (r) => r.dedupeKey,
            ),
          )
          const seenInRun = new Set<string>()

          for (const item of accepted) {
            const alreadyExists = existingKeys.has(item.dedupeKey) || seenInRun.has(item.dedupeKey)
            seenInRun.add(item.dedupeKey)

            if (input.dryRun) {
              if (alreadyExists) summary.updated++
              else summary.created++
              continue
            }

            try {
              const { startup } = item.candidate
              const batchNote = [
                startup.batch ? `YC ${startup.batch}` : startup.foundedYear ? `Founded ${startup.foundedYear}` : '',
                startup.teamSize ? `~${startup.teamSize} employees` : '',
              ]
                .filter(Boolean)
                .join(' · ')
              const fullDescription = [batchNote, startup.description ?? ''].filter(Boolean).join(' — ')

              const companyId = await jobsRepo.ensureCompany(
                userId,
                startup.name,
                normalizeCompanyName(startup.name),
                {
                  websiteUrl: startup.websiteUrl ?? null,
                  websiteDomain: websiteDomainOf(startup.websiteUrl),
                  industry: startup.industry ?? '',
                  description: fullDescription,
                  stage: startup.stage ?? 'SEED',
                  location: startup.location ?? item.candidate.location,
                  careersUrl: startup.careersUrl ?? null,
                },
              )

              const skills =
                item.candidate.skills && item.candidate.skills.length > 0
                  ? item.candidate.skills
                  : extractSkills(`${item.candidate.title} ${item.candidate.description}`)

              const fields = {
                companyId,
                sourceId,
                externalId: item.candidate.externalId.slice(0, 120),
                dedupeKey: item.dedupeKey,
                title: item.candidate.title.slice(0, 160),
                description: item.candidate.description.slice(0, 4000),
                roleType: item.candidate.roleType ?? inferRoleType(item.candidate.title, item.candidate.description),
                employmentType: item.employmentType,
                remoteType: item.candidate.remoteType ?? inferRemoteType(item.candidate.location, item.candidate.description),
                location: item.candidate.location.slice(0, 120),
                experienceMinYears: item.candidate.experienceMinYears ?? null,
                experienceMaxYears: item.candidate.experienceMaxYears ?? null,
                stipendMin: item.candidate.stipendMin ?? null,
                stipendMax: item.candidate.stipendMax ?? null,
                currency: (item.candidate.currency ?? 'USD').slice(0, 3).toUpperCase(),
                applyUrl: item.candidate.applyUrl.slice(0, 300),
                sourceUrl: item.candidate.sourceUrl.slice(0, 300),
                lastVerifiedAt: new Date(),
              }

              const current = await jobsRepo.findDuplicate(userId, item.dedupeKey)
              if (current) {
                await jobsRepo.update(current.id, fields, skills)
                summary.updated++
              } else {
                await jobsRepo.create(userId, fields, skills)
                summary.created++
              }
            } catch (err) {
              summary.skipped++
              logger.warn({ err, externalId: item.candidate.externalId }, 'ingestion row skipped')
            }
          }

          if (runId && sourceId) {
            await db.$transaction([
              db.ingestionRun.update({
                where: { id: runId },
                data: {
                  status: 'SUCCEEDED',
                  finishedAt: new Date(),
                  fetchedCount: summary.fetched,
                  createdCount: summary.created,
                  updatedCount: summary.updated,
                },
              }),
              db.jobSource.update({ where: { id: sourceId }, data: { lastRunAt: new Date() } }),
            ])
          }
        } catch (err) {
          summary.status = 'FAILED'
          summary.errorMessage = err instanceof Error ? err.message : 'Adapter failed unexpectedly.'
          logger.error({ err, adapterId }, 'ingestion adapter failed')
          if (runId) {
            await db.ingestionRun.update({
              where: { id: runId },
              data: { status: 'FAILED', finishedAt: new Date(), errorMessage: summary.errorMessage.slice(0, 500) },
            })
          }
        }

        results.push(summary)
      }

      return { dryRun: input.dryRun, results }
    },
  }
}
