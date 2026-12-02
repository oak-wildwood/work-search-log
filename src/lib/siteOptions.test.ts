import { describe, expect, it } from 'vitest'
import { siteChoices } from './siteOptions'

describe('siteChoices', () => {
  it("lists the state's options first, then the claimant's", () => {
    expect(siteChoices(['LinkedIn', 'Indeed'], ['My Job Search Skill'])).toEqual([
      'LinkedIn',
      'Indeed',
      'My Job Search Skill',
    ])
  })

  it('drops a custom option the state already offers, in any case', () => {
    expect(siteChoices(['LinkedIn'], ['linkedin', 'Hacker News', 'hacker news'])).toEqual([
      'LinkedIn',
      'Hacker News',
    ])
  })

  it('is just the state list when there are no custom options', () => {
    expect(siteChoices(['LinkedIn'], [])).toEqual(['LinkedIn'])
  })
})
