import { randomUUID } from 'node:crypto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import { buildTestApp, signedInAs } from '../../test/testApp.js'
import { resetDatabase } from '../../test/resetDatabase.js'

const { app, db } = buildTestApp()
const ORIGIN = 'http://localhost:5173'
let cookie: string
let otherCookie: string
let companyId: string
let otherCompanyId: string

beforeEach(async () => {
  await resetDatabase(db)
  cookie = await signedInAs(db, 'owner@example.com')
  otherCookie = await signedInAs(db, 'other@example.com')
  const me = await db.user.findUniqueOrThrow({ where: { email: 'owner@example.com' } })
  const them = await db.user.findUniqueOrThrow({ where: { email: 'other@example.com' } })
  companyId = (await db.company.create({ data: { userId: me.id, name: 'Acme Inc.', normalizedName: 'acme' } })).id
  otherCompanyId = (await db.company.create({ data: { userId: them.id, name: 'Beta', normalizedName: 'beta' } })).id
})

afterAll(async () => {
  await db.$disconnect()
})

const post = (path: string, body: object, auth = cookie) =>
  request(app).post(`/api/v1${path}`).set('Cookie', auth).set('Origin', ORIGIN).send(body)
const patch = (path: string, body: object, auth = cookie) =>
  request(app).patch(`/api/v1${path}`).set('Cookie', auth).set('Origin', ORIGIN).send(body)
const get = (path: string, auth = cookie) => request(app).get(`/api/v1${path}`).set('Cookie', auth)

const job = (overrides: Record<string, unknown> = {}) => ({
  companyId,
  title: 'Backend Intern',
  applyUrl: 'https://acme.io/careers/backend-intern',
  location: 'Bengaluru',
  remoteType: 'HYBRID',
  roleType: 'backend',
  stipendMin: 20000,
  stipendMax: 30000,
  skills: ['TypeScript', 'PostgreSQL'],
  ...overrides,
})

async function createJob(overrides: Record<string, unknown> = {}) {
  const response = await post('/jobs', job(overrides))
  expect(response.status).toBe(201)
  return response.body.data as { id: string; title: string; bookmarked: boolean; stipendMax: number | null }
}

describe('jobs: create, edit, delete', () => {
  it('creates a job with skills and returns it', async () => {
    const created = await createJob()
    expect(created.title).toBe('Backend Intern')
    const detail = await get(`/jobs/${created.id}`)
    expect(detail.body.data).toMatchObject({ skills: ['PostgreSQL', 'TypeScript'], company: { id: companyId, name: 'Acme Inc.' }, bookmarked: false })
  })

  it('refuses the same job twice, and names the existing one', async () => {
    const first = await createJob()
    const again = await post('/jobs', job({ title: '  backend   intern ' }))
    expect(again.status).toBe(409)
    expect(again.body.error.code).toBe('DUPLICATE_JOB')
    expect(again.body.error.details[0].message).toBe(first.id)
  })

  it('refuses a company that is not yours', async () => {
    const response = await post('/jobs', job({ companyId: otherCompanyId }))
    expect(response.status).toBe(400)
  })

  it('refuses a stipend maximum below the minimum and a link that is not http(s)', async () => {
    expect((await post('/jobs', job({ stipendMin: 30000, stipendMax: 10000 }))).status).toBe(400)
    expect((await post('/jobs', job({ applyUrl: 'ftp://x' }))).status).toBe(400)
  })

  it('edits fields, replaces skills, and marks verified', async () => {
    const created = await createJob()
    const response = await patch(`/jobs/${created.id}`, { skills: ['Go'], markVerified: true, status: 'CLOSED' })
    expect(response.body.data).toMatchObject({ skills: ['Go'], status: 'CLOSED' })
    expect(response.body.data.lastVerifiedAt).not.toBeNull()
  })

  it('an edit that makes it a duplicate is refused', async () => {
    await createJob()
    const second = await createJob({ title: 'Data Intern', applyUrl: 'https://acme.io/careers/data' })
    // The key is title + location + apply link, so the edit must make all three match the first job.
    const response = await patch(`/jobs/${second.id}`, { title: 'Backend Intern', applyUrl: 'https://acme.io/careers/backend-intern', location: 'Bengaluru' })
    expect(response.status).toBe(409)
  })

  it('deletes a job; other users cannot see or change it', async () => {
    const created = await createJob()
    expect((await get(`/jobs/${created.id}`, otherCookie)).status).toBe(404)
    expect((await patch(`/jobs/${created.id}`, { title: 'x' }, otherCookie)).status).toBe(404)
    expect((await request(app).delete(`/api/v1/jobs/${created.id}`).set('Cookie', cookie).set('Origin', ORIGIN)).status).toBe(200)
    expect((await get(`/jobs/${created.id}`)).status).toBe(404)
  })
})

describe('jobs: list and filters', () => {
  beforeEach(async () => {
    await createJob({ title: 'Backend Intern', remoteType: 'REMOTE', stipendMin: 15000, stipendMax: 25000, skills: ['TypeScript'] })
    await createJob({ title: 'Frontend Intern', applyUrl: 'https://acme.io/f', remoteType: 'ONSITE', stipendMin: 30000, stipendMax: 40000, roleType: 'frontend', skills: ['React'] })
    await createJob({ title: 'Data Intern', applyUrl: 'https://acme.io/d', remoteType: 'HYBRID', stipendMin: null, stipendMax: null, roleType: 'data', skills: [] })
  })

  it('filters by remote type, role, skill and stipend', async () => {
    const titles = async (query: string) => (await get(`/jobs?${query}`)).body.data.items.map((j: { title: string }) => j.title).sort()
    expect(await titles('remoteType=REMOTE')).toEqual(['Backend Intern'])
    expect(await titles('roleType=frontend')).toEqual(['Frontend Intern'])
    expect(await titles('skill=react')).toEqual(['Frontend Intern'])
    // Stipend: a job qualifies when its best figure (max, or min when no max) reaches the wanted amount.
    expect(await titles('stipendMin=30000')).toEqual(['Frontend Intern'])
  })

  it('searches job titles and company names, and pages the results', async () => {
    expect((await get('/jobs?q=acme')).body.data.total).toBe(3)
    const page = await get('/jobs?pageSize=2&page=2')
    expect(page.body.data).toMatchObject({ total: 3, page: 2, pageSize: 2, pageCount: 2 })
    expect(page.body.data.items).toHaveLength(1)
  })

  it('bookmarks show up in the list for that user only', async () => {
    const created = await createJob({ title: 'Saved Role', applyUrl: 'https://acme.io/s' })
    expect((await request(app).put(`/api/v1/jobs/${created.id}/bookmark`).set('Cookie', cookie).set('Origin', ORIGIN)).body.data.bookmarked).toBe(true)
    expect((await request(app).put(`/api/v1/jobs/${created.id}/bookmark`).set('Cookie', cookie).set('Origin', ORIGIN)).status).toBe(200)

    expect((await get('/jobs?bookmarked=true')).body.data.items.map((j: { title: string }) => j.title)).toEqual(['Saved Role'])
    expect((await get('/jobs?bookmarked=true', otherCookie)).body.data.items).toEqual([])

    await request(app).delete(`/api/v1/jobs/${created.id}/bookmark`).set('Cookie', cookie).set('Origin', ORIGIN)
    expect((await get('/jobs?bookmarked=true')).body.data.items).toEqual([])
  })

  it('lists 500 jobs and filters them within the time budget', async () => {
    const rows = Array.from({ length: 500 }, (_, i) => ({
      userId: (db as never as { _user?: string })._user ?? undefined,
      companyId,
      dedupeKey: randomUUID(),
      title: `Bulk role ${i}`,
      applyUrl: `https://acme.io/bulk/${i}`,
      remoteType: i % 2 === 0 ? ('REMOTE' as const) : ('ONSITE' as const),
      stipendMin: 10000 + i,
      stipendMax: 20000 + i,
    }))
    const me = await db.user.findUniqueOrThrow({ where: { email: 'owner@example.com' } })
    await db.jobPosting.createMany({ data: rows.map((r) => ({ ...r, userId: me.id })) })

    const started = performance.now()
    const response = await get('/jobs?remoteType=REMOTE&stipendMin=20000&pageSize=25')
    const elapsed = performance.now() - started
    expect(response.status).toBe(200)
    expect(response.body.data.total).toBeGreaterThan(0)
    console.log(`500-job filtered list: ${elapsed.toFixed(0)} ms`)
    expect(elapsed).toBeLessThan(500)
  })
})

describe('jobs: CSV import', () => {
  const header = 'title,company,location,applyUrl,roleType,remoteType,stipendMin,stipendMax,skills,description'
  const importCsv = (csv: string, dryRun = false, auth = cookie) =>
    request(app)
      .post(`/api/v1/jobs/import${dryRun ? '?dryRun=true' : ''}`)
      .set('Cookie', auth)
      .set('Origin', ORIGIN)
      .attach('file', Buffer.from(csv, 'utf8'), { filename: 'jobs.csv', contentType: 'text/csv' })

  it('refuses a file without the required columns', async () => {
    const response = await importCsv('title,company\nIntern,Acme\n')
    expect(response.status).toBe(400)
    expect(response.body.error.details[0].message).toContain('location')
  })

  it('dry run reports what would happen and writes nothing', async () => {
    const csv = `${header}\nBackend Intern,Acme Inc.,Pune,https://acme.io/1,backend,REMOTE,20000,25000,TypeScript;PostgreSQL,"Build APIs, and tests"\n`
    const response = await importCsv(csv, true)
    expect(response.body.data).toMatchObject({ dryRun: true, created: 1, updated: 0, skipped: 0 })
    expect(await db.jobPosting.count()).toBe(0)
  })

  it('imports rows, reports bad ones by line number, and does not duplicate on a second import', async () => {
    const csv = [
      header,
      'Backend Intern,Acme Inc.,Pune,https://acme.io/1,backend,REMOTE,20000,25000,TypeScript;PostgreSQL,"Build APIs, and tests"',
      'Bad Row,Acme,Pune,not-a-link,,,,,,',
      'Data Intern,Acme,Pune,https://acme.io/2,data,,,,,',
    ].join('\n')

    const first = await importCsv(csv)
    expect(first.body.data).toMatchObject({ created: 2, updated: 0, skipped: 1 })
    expect(first.body.data.errors).toEqual([{ row: 3, message: 'Apply link must start with http:// or https://.' }])

    const second = await importCsv(csv)
    expect(second.body.data).toMatchObject({ created: 0, updated: 2, skipped: 1 })
    expect(await db.jobPosting.count()).toBe(2)
    const me = await db.user.findUniqueOrThrow({ where: { email: 'owner@example.com' } })
    expect(await db.company.count({ where: { userId: me.id } })).toBe(1)
  })

  it('a second company name that normalises the same reuses the company', async () => {
    const csv = `${header}\nIntern,Acme,Pune,https://acme.io/9,,,,,,\n`
    await importCsv(csv)
    expect(await db.company.count({ where: { userId: (await db.user.findFirstOrThrow({ where: { email: 'owner@example.com' } })).id } })).toBe(1)
  })
})

describe('matching', () => {
  async function resumeWithSkills(skills: string[], label = 'Main', owner = 'owner@example.com') {
    const user = await db.user.findUniqueOrThrow({ where: { email: owner } })
    const resume = await db.resume.create({
      data: { userId: user.id, label, fileName: 'cv.pdf', storageKey: `k/${randomUUID()}.pdf`, fileSize: 10, rawText: 'x', parseStatus: 'PARSED', isPrimary: true },
    })
    for (const name of skills) {
      const skill = await db.skill.upsert({ where: { key: name.toLowerCase() }, create: { key: name.toLowerCase(), name }, update: {} })
      await db.resumeSkill.create({ data: { resumeId: resume.id, skillId: skill.id } })
    }
    return resume.id
  }

  it('scores a job against a resume, with a breakdown and missing skills', async () => {
    const resumeId = await resumeWithSkills(['TypeScript'])
    const created = await createJob({ skills: ['TypeScript', 'Kubernetes'] })

    const response = await get(`/jobs/${created.id}/match?resumeId=${resumeId}`)
    expect(response.status).toBe(200)
    expect(response.body.data).toMatchObject({ matchedSkills: ['TypeScript'], missingSkills: ['Kubernetes'], algorithmVersion: 'weighted-v1' })
    expect(Object.keys(response.body.data.breakdown)).toEqual(['skills', 'role', 'experience', 'location'])
  })

  it('saves the score and reuses it until the job changes', async () => {
    const resumeId = await resumeWithSkills(['TypeScript'])
    const created = await createJob()
    await get(`/jobs/${created.id}/match?resumeId=${resumeId}`)
    const before = await db.matchResult.findFirstOrThrow()

    await get(`/jobs/${created.id}/match?resumeId=${resumeId}`)
    expect((await db.matchResult.findFirstOrThrow()).computedAt).toEqual(before.computedAt)
    expect(await db.matchResult.count()).toBe(1)

    await new Promise((resolve) => setTimeout(resolve, 20))
    await patch(`/jobs/${created.id}`, { description: 'Changed' })
    await get(`/jobs/${created.id}/match?resumeId=${resumeId}`)
    expect((await db.matchResult.findFirstOrThrow()).computedAt.getTime()).toBeGreaterThan(before.computedAt.getTime())
  })

  it('will not score another user\u2019s resume', async () => {
    const otherResume = await resumeWithSkills(['Go'], 'Theirs', 'other@example.com')
    const created = await createJob()
    expect((await get(`/jobs/${created.id}/match?resumeId=${otherResume}`)).status).toBe(404)
  })

  it('recommends active jobs, best match first, and skips closed ones', async () => {
    const resumeId = await resumeWithSkills(['TypeScript', 'PostgreSQL'])
    await createJob({ title: 'Weak fit', applyUrl: 'https://acme.io/w', skills: ['Rust'] })
    await createJob({ title: 'Strong fit', applyUrl: 'https://acme.io/s2', skills: ['TypeScript', 'PostgreSQL'] })
    await createJob({ title: 'Closed', applyUrl: 'https://acme.io/c', skills: ['TypeScript'], status: 'CLOSED' })

    const response = await get(`/matching/recommendations?resumeId=${resumeId}&limit=10`)
    const titles = response.body.data.map((r: { job: { title: string } }) => r.job.title)
    expect(titles).toEqual(['Strong fit', 'Weak fit'])
    expect(response.body.data[0].match.score).toBeGreaterThan(response.body.data[1].match.score)
  })

  it('asks for a resume when there is none', async () => {
    const response = await get('/matching/recommendations')
    expect(response.status).toBe(400)
  })
})
