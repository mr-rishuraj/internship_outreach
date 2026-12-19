import { describe, expect, it } from 'vitest'
import { parseCsv } from './csv.js'

describe('parseCsv', () => {
  it('reads plain rows and skips empty lines', () => {
    expect(parseCsv('a,b\n\n1,2\n')).toEqual([['a', 'b'], ['1', '2']])
  })

  it('handles quoted commas, quotes and line breaks', () => {
    expect(parseCsv('title,desc\n"Backend, Intern","Say ""hi""\nthere"\n')).toEqual([
      ['title', 'desc'],
      ['Backend, Intern', 'Say "hi"\nthere'],
    ])
  })

  it('handles CRLF endings and a byte-order mark', () => {
    expect(parseCsv('\uFEFFtitle,company\r\nIntern,Acme\r\n')).toEqual([
      ['title', 'company'],
      ['Intern', 'Acme'],
    ])
  })
})
