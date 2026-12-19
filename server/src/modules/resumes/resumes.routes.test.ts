import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import { buildTestApp, signedInAs } from '../../test/testApp.js'
import { resetDatabase } from '../../test/resetDatabase.js'
import { samplePdf } from '../../test/samplePdf.js'

const { app, db } = buildTestApp()
const { app: noAiApp, db: noAiDb } = buildTestApp({ extractor: null })

let cookie: string
let otherCookie: string

beforeEach(async () => {
  await resetDatabase(db)
  cookie = await signedInAs(db, 'owner@example.com')
  otherCookie = await signedInAs(db, 'other@example.com')
})

afterAll(async () => {
  await db.$disconnect()
  await noAiDb.$disconnect()
})

function upload(target = app, data: Buffer = samplePdf(), label?: string, auth = cookie) {
  const req = request(target).post('/api/v1/resumes').set('Cookie', auth).set('Origin', 'http://localhost:5173')
  if (label) req.field('label', label)
  return req.attach('file', data, { filename: 'cv.pdf', contentType: 'application/pdf' })
}

describe('PUT/GET /profile', () => {
  it('returns empty defaults before the first save', async () => {
    const response = await request(app).get('/api/v1/profile').set('Cookie', cookie)
    expect(response.status).toBe(200)
    expect(response.body.data).toEqual({
      headline: '',
      location: '',
      preferredRoleTypes: [],
      remotePreference: 'UNKNOWN',
      minStipendMonthly: null,
    })
  })

  it('saves and returns the profile', async () => {
    const body = {
      headline: 'Backend student',
      location: 'Pilani',
      preferredRoleTypes: ['backend', 'data'],
      remotePreference: 'HYBRID',
      minStipendMonthly: 20000,
    }
    const saved = await request(app).put('/api/v1/profile').set('Cookie', cookie).set('Origin', 'http://localhost:5173').send(body)
    expect(saved.status).toBe(200)

    const read = await request(app).get('/api/v1/profile').set('Cookie', cookie)
    expect(read.body.data).toEqual(body)
  })

  it('refuses a role type that is not in the Jobs filter list', async () => {
    const response = await request(app)
      .put('/api/v1/profile')
      .set('Cookie', cookie)
      .set('Origin', 'http://localhost:5173')
      .send({ headline: '', location: '', preferredRoleTypes: ['astronaut'], remotePreference: 'UNKNOWN', minStipendMonthly: null })
    expect(response.status).toBe(400)
    expect(response.body.error.details[0].path).toContain('preferredRoleTypes')
  })

  it('requires sign-in', async () => {
    expect((await request(app).get('/api/v1/profile')).status).toBe(401)
  })
})

describe('POST /resumes (upload)', () => {
  it('refuses a file that is not a PDF, even if it is named .pdf', async () => {
    const response = await upload(app, Buffer.from('just some text, not a pdf'))
    expect(response.status).toBe(400)
    expect(response.body.error.details[0].message).toBe('The file is not a PDF.')
    expect(await db.resume.count()).toBe(0)
  })

  it('stores a PDF, reads its text and extracts skills and projects', async () => {
    const response = await upload(app, samplePdf(), 'Backend 2026')
    expect(response.status).toBe(201)
    expect(response.body.data).toMatchObject({
      label: 'Backend 2026',
      fileName: 'cv.pdf',
      isPrimary: true,
      parseStatus: 'PARSED',
      skills: ['Node.js', 'React'],
      projects: [{ name: 'Realtime chat', technologies: ['Redis'], url: '' }],
    })
    // The storage key and raw text never reach the browser.
    expect(JSON.stringify(response.body)).not.toMatch(/storageKey|rawText/)
  })

  it('keeps the upload and marks it SKIPPED when AI extraction is off', async () => {
    const response = await upload(noAiApp, samplePdf(), 'No AI', cookie)
    expect(response.status).toBe(201)
    expect(response.body.data.parseStatus).toBe('SKIPPED')
    expect(response.body.data.skills).toEqual([])
  })

  it('makes only the first resume primary', async () => {
    const first = await upload(app, samplePdf(), 'First')
    const second = await upload(app, samplePdf(), 'Second')
    expect(first.body.data.isPrimary).toBe(true)
    expect(second.body.data.isPrimary).toBe(false)
  })
})

describe('resume edits and actions', () => {
  async function createResume(label = 'Main') {
    const response = await upload(app, samplePdf(), label)
    return response.body.data.id as string
  }

  it('PATCH replaces the skill and project lists and keeps the label', async () => {
    const id = await createResume()
    const response = await request(app)
      .patch(`/api/v1/resumes/${id}`)
      .set('Cookie', cookie)
      .set('Origin', 'http://localhost:5173')
      .send({
        skills: ['PostgreSQL', 'react'],
        projects: [{ name: 'Shop API', description: '', technologies: ['Express'], url: 'https://github.com/x/y' }],
      })

    expect(response.status).toBe(200)
    expect(response.body.data.label).toBe('Main')
    // "react" matches the existing skill "React" (same lower-case key), so the first spelling is kept.
    expect(response.body.data.skills).toEqual(['PostgreSQL', 'React'])
    expect(response.body.data.projects).toHaveLength(1)
  })

  it('PATCH refuses a project link that is not https', async () => {
    const id = await createResume()
    const response = await request(app)
      .patch(`/api/v1/resumes/${id}`)
      .set('Cookie', cookie)
      .set('Origin', 'http://localhost:5173')
      .send({ projects: [{ name: 'X', description: '', technologies: [], url: 'http://insecure.example' }] })
    expect(response.status).toBe(400)
  })

  it('makes a resume primary and clears the previous one', async () => {
    const firstId = await createResume('First')
    const secondId = await createResume('Second')

    const response = await request(app)
      .post(`/api/v1/resumes/${secondId}/primary`)
      .set('Cookie', cookie)
      .set('Origin', 'http://localhost:5173')
    expect(response.body.data.isPrimary).toBe(true)

    const primaries = await db.resume.findMany({ where: { isPrimary: true } })
    expect(primaries.map((r) => r.id)).toEqual([secondId])
    expect(firstId).not.toBe(secondId)
  })

  it('keeps exactly one primary when two swaps race', async () => {
    const firstId = await createResume('First')
    const secondId = await createResume('Second')
    const swap = (id: string) =>
      request(app).post(`/api/v1/resumes/${id}/primary`).set('Cookie', cookie).set('Origin', 'http://localhost:5173')

    const results = await Promise.all([swap(firstId), swap(secondId), swap(firstId), swap(secondId)])

    // Each request either succeeds or is told to retry. Never a server error.
    for (const result of results) expect([200, 409]).toContain(result.status)
    const primaries = await db.resume.count({ where: { isPrimary: true } })
    expect(primaries).toBe(1)
  })

  it('returns the PDF to its owner, with no-store caching', async () => {
    const id = await createResume()
    const response = await request(app).get(`/api/v1/resumes/${id}/file`).set('Cookie', cookie).responseType('blob')
    expect(response.status).toBe(200)
    expect(response.headers['content-type']).toBe('application/pdf')
    expect(response.headers['cache-control']).toBe('private, no-store')
    expect(Buffer.from(response.body).subarray(0, 5).toString()).toBe('%PDF-')
  })

  it('does not reveal another user\u2019s resume', async () => {
    const id = await createResume()
    const other = await request(app).get(`/api/v1/resumes/${id}`).set('Cookie', otherCookie)
    expect(other.status).toBe(404)
    const file = await request(app).get(`/api/v1/resumes/${id}/file`).set('Cookie', otherCookie)
    expect(file.status).toBe(404)
  })

  it('DELETE removes the resume; a second delete is a 404', async () => {
    const id = await createResume()
    const first = await request(app).delete(`/api/v1/resumes/${id}`).set('Cookie', cookie).set('Origin', 'http://localhost:5173')
    expect(first.status).toBe(200)
    const second = await request(app).delete(`/api/v1/resumes/${id}`).set('Cookie', cookie).set('Origin', 'http://localhost:5173')
    expect(second.status).toBe(404)
  })

  it('rejects a malformed id before it reaches the database', async () => {
    const response = await request(app).get('/api/v1/resumes/not-a-uuid').set('Cookie', cookie)
    expect(response.status).toBe(400)
  })
})
