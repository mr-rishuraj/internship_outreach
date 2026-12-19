import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import { buildTestApp, signedInAs } from '../../test/testApp.js'
import { resetDatabase } from '../../test/resetDatabase.js'

const { app, db } = buildTestApp()
const ORIGIN = 'http://localhost:5173'
let cookie: string
let otherCookie: string

beforeEach(async () => {
  await resetDatabase(db)
  cookie = await signedInAs(db, 'owner@example.com')
  otherCookie = await signedInAs(db, 'other@example.com')
})

afterAll(async () => {
  await db.$disconnect()
})

const post = (path: string, body: object, auth = cookie) =>
  request(app).post(`/api/v1${path}`).set('Cookie', auth).set('Origin', ORIGIN).send(body)
const patch = (path: string, body: object, auth = cookie) =>
  request(app).patch(`/api/v1${path}`).set('Cookie', auth).set('Origin', ORIGIN).send(body)
const del = (path: string, auth = cookie) => request(app).delete(`/api/v1${path}`).set('Cookie', auth).set('Origin', ORIGIN)
const get = (path: string, auth = cookie) => request(app).get(`/api/v1${path}`).set('Cookie', auth)

async function createCompany(body: object = { name: 'Acme Inc.', website: 'https://www.acme.io' }) {
  const response = await post('/companies', body)
  expect(response.status).toBe(201)
  return response.body.data as { id: string; name: string; contactsCount: number }
}

describe('companies: create and duplicates', () => {
  it('creates a company with defaults and returns it', async () => {
    const company = await createCompany({ name: 'Beta Labs' })
    expect(company).toMatchObject({ name: 'Beta Labs' })
    const detail = await get(`/companies/${company.id}`)
    expect(detail.body.data).toMatchObject({ website: null, stage: 'OTHER', openJobsCount: 0, contactsCount: 0 })
  })

  it('refuses "Acme" when "Acme Inc." exists, and names the existing company', async () => {
    const existing = await createCompany({ name: 'Acme Inc.' })
    const response = await post('/companies', { name: 'Acme' })

    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe('DUPLICATE_COMPANY')
    expect(response.body.error.details).toEqual([{ path: 'existingId', message: existing.id }])
  })

  it('refuses a different name on the same website domain', async () => {
    const existing = await createCompany({ name: 'Acme Inc.', website: 'https://acme.io' })
    const response = await post('/companies', { name: 'Totally Different', website: 'https://www.acme.io/careers' })
    expect(response.status).toBe(409)
    expect(response.body.error.details[0].message).toBe(existing.id)
  })

  it('lets another user create a company with the same name', async () => {
    await createCompany({ name: 'Acme Inc.' })
    const response = await post('/companies', { name: 'Acme Inc.' }, otherCookie)
    expect(response.status).toBe(201)
  })

  it('refuses a website that is not http or https', async () => {
    const response = await post('/companies', { name: 'Gamma', website: 'javascript:alert(1)' })
    expect(response.status).toBe(400)
  })

  it('rejects a changed name that collides with another company, but allows keeping its own name', async () => {
    await createCompany({ name: 'Acme Inc.' })
    const other = await createCompany({ name: 'Zeta' })

    expect((await patch(`/companies/${other.id}`, { name: 'acme' })).status).toBe(409)
    expect((await patch(`/companies/${other.id}`, { name: 'Zeta', industry: 'Fintech' })).status).toBe(200)
  })
})

describe('companies: list, edit, delete', () => {
  it('filters the list by search text', async () => {
    await createCompany({ name: 'Acme Inc.', location: 'Bengaluru' })
    await createCompany({ name: 'Beta Labs', location: 'Pune' })

    const response = await get('/companies?q=pune')
    expect(response.body.data.map((c: { name: string }) => c.name)).toEqual(['Beta Labs'])
  })

  it('keeps other users companies out of the list and returns 404 for them', async () => {
    const mine = await createCompany({ name: 'Mine' })
    expect((await get('/companies', otherCookie)).body.data).toEqual([])
    expect((await get(`/companies/${mine.id}`, otherCookie)).status).toBe(404)
    expect((await patch(`/companies/${mine.id}`, { name: 'Hacked' }, otherCookie)).status).toBe(404)
    expect((await del(`/companies/${mine.id}`, otherCookie)).status).toBe(404)
  })

  it('deleting a company removes its contacts and notes', async () => {
    const company = await createCompany()
    await post(`/companies/${company.id}/contacts`, { fullName: 'Asha' })
    await post(`/companies/${company.id}/notes`, { body: 'Called' })

    expect((await del(`/companies/${company.id}`)).status).toBe(200)
    expect(await db.contact.count()).toBe(0)
    expect(await db.note.count()).toBe(0)
  })
})

describe('contacts', () => {
  it('only one contact per company can be primary; making another primary clears the first', async () => {
    const company = await createCompany()
    const a = await post(`/companies/${company.id}/contacts`, { fullName: 'A', isPrimary: true })
    const b = await post(`/companies/${company.id}/contacts`, { fullName: 'B' })
    expect(a.body.data.isPrimary).toBe(true)

    await patch(`/contacts/${b.body.data.id}`, { isPrimary: true })
    const list = await get(`/companies/${company.id}/contacts`)
    expect(list.body.data.filter((c: { isPrimary: boolean }) => c.isPrimary).map((c: { fullName: string }) => c.fullName)).toEqual(['B'])
  })

  it('a second primary created at the same moment is refused, not duplicated', async () => {
    const company = await createCompany()
    const results = await Promise.all([
      post(`/companies/${company.id}/contacts`, { fullName: 'X', isPrimary: true }),
      post(`/companies/${company.id}/contacts`, { fullName: 'Y', isPrimary: true }),
    ])
    for (const result of results) expect([201, 409]).toContain(result.status)
    expect(await db.contact.count({ where: { companyId: company.id, isPrimary: true } })).toBe(1)
  })

  it('stores email in lower case and rejects an invalid one', async () => {
    const company = await createCompany()
    const ok = await post(`/companies/${company.id}/contacts`, { fullName: 'C', email: 'Hello@Acme.IO' })
    expect(ok.body.data.email).toBe('hello@acme.io')
    expect((await post(`/companies/${company.id}/contacts`, { fullName: 'D', email: 'nope' })).status).toBe(400)
  })

  it('deleting a contact keeps its notes, with the link cleared', async () => {
    const company = await createCompany()
    const contact = await post(`/companies/${company.id}/contacts`, { fullName: 'E' })
    const note = await post(`/companies/${company.id}/notes`, { body: 'Met at talk', contactId: contact.body.data.id })

    await del(`/contacts/${contact.body.data.id}`)
    const notes = await get(`/companies/${company.id}/notes`)
    expect(notes.body.data[0].id).toBe(note.body.data.id)
    expect(notes.body.data[0].contactId).toBeNull()
  })
})

describe('notes', () => {
  it('lists notes newest first and deletes one', async () => {
    const company = await createCompany()
    await post(`/companies/${company.id}/notes`, { body: 'first' })
    const second = await post(`/companies/${company.id}/notes`, { body: 'second' })

    const list = await get(`/companies/${company.id}/notes`)
    expect(list.body.data.map((n: { body: string }) => n.body)).toEqual(['second', 'first'])

    expect((await del(`/notes/${second.body.data.id}`)).status).toBe(200)
    expect((await del(`/notes/${second.body.data.id}`)).status).toBe(404)
  })

  it('refuses a note tied to a contact from a different company', async () => {
    const one = await createCompany({ name: 'One' })
    const two = await createCompany({ name: 'Two' })
    const contact = await post(`/companies/${two.id}/contacts`, { fullName: 'Z' })

    const response = await post(`/companies/${one.id}/notes`, { body: 'x', contactId: contact.body.data.id })
    expect(response.status).toBe(400)
  })

  it('rejects an empty note', async () => {
    const company = await createCompany()
    expect((await post(`/companies/${company.id}/notes`, { body: '   ' })).status).toBe(400)
  })
})
