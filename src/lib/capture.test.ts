import { describe, expect, it } from 'vitest'
import { captureSourceHost, parseCaptureHash } from './capture'

function link(params: Record<string, string>): string {
  return '#capture?' + new URLSearchParams(params).toString()
}

describe('parseCaptureHash', () => {
  it('reads the title, employer and URL', () => {
    expect(
      parseCaptureHash(
        link({
          title: 'Frontend Engineer',
          employer: 'Acme & Co',
          url: 'https://jobs.example.com/1?a=b',
        }),
      ),
    ).toEqual({
      jobType: 'Frontend Engineer',
      employer: 'Acme & Co',
      address: 'https://jobs.example.com/1?a=b',
    })
  })

  it('ignores any other fragment', () => {
    expect(parseCaptureHash('')).toBeNull()
    expect(parseCaptureHash('#weeks')).toBeNull()
  })

  it('returns null when the link carries nothing', () => {
    expect(parseCaptureHash('#capture?')).toBeNull()
    expect(parseCaptureHash(link({ title: '   ' }))).toBeNull()
  })

  it('collapses whitespace and caps the length', () => {
    const job = parseCaptureHash(
      link({ title: '  Senior\n  Engineer ', employer: 'x'.repeat(5000) }),
    )
    expect(job?.jobType).toBe('Senior Engineer')
    expect(job?.employer).toHaveLength(2000)
  })

  it('drops a URL that is not a web address', () => {
    const job = parseCaptureHash(link({ title: 'Engineer', url: 'javascript:alert(1)' }))
    expect(job?.address).toBe('')
  })

  it('fills only the fields it was given', () => {
    expect(parseCaptureHash(link({ url: 'https://example.com/job' }))).toEqual({
      jobType: '',
      employer: '',
      address: 'https://example.com/job',
    })
  })
})

describe('captureSourceHost', () => {
  it('names the host the posting came from', () => {
    expect(
      captureSourceHost({ jobType: '', employer: '', address: 'https://boards.example.com/x' }),
    ).toBe('boards.example.com')
  })

  it('is empty without a URL', () => {
    expect(captureSourceHost({ jobType: 'Engineer', employer: '', address: '' })).toBe('')
  })
})
