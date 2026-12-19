import { sameTags, toggleTag } from './tags'

describe('toggleTag', () => {
  it('adds a new tag at the end', () => {
    expect(toggleTag([], 'COFFEE')).toEqual({ tags: ['COFFEE'], hitLimit: false })
    expect(toggleTag(['COFFEE'], 'BORED')).toEqual({ tags: ['COFFEE', 'BORED'], hitLimit: false })
  })

  it('removes a tag that is already picked', () => {
    expect(toggleTag(['COFFEE', 'BORED'], 'COFFEE')).toEqual({ tags: ['BORED'], hitLimit: false })
    expect(toggleTag(['COFFEE'], 'COFFEE')).toEqual({ tags: [], hitLimit: false })
  })

  it('ignores a new tag at the limit and reports it', () => {
    const selected = ['COFFEE', 'BORED'] as const
    const result = toggleTag([...selected], 'SOCIAL')
    expect(result).toEqual({ tags: ['COFFEE', 'BORED'], hitLimit: true })
  })

  it('still removes a picked tag at the limit', () => {
    expect(toggleTag(['COFFEE', 'BORED'], 'BORED')).toEqual({ tags: ['COFFEE'], hitLimit: false })
  })

  it('keeps the order of the remaining tags and does not mutate the input', () => {
    const selected = ['STRESSED', 'COFFEE'] as ('STRESSED' | 'COFFEE')[]
    expect(toggleTag(selected, 'STRESSED').tags).toEqual(['COFFEE'])
    expect(toggleTag(['COFFEE'], 'STRESSED').tags).toEqual(['COFFEE', 'STRESSED'])
    expect(selected).toEqual(['STRESSED', 'COFFEE'])
  })

  it('honours a custom max', () => {
    expect(toggleTag(['COFFEE'], 'BORED', 1)).toEqual({ tags: ['COFFEE'], hitLimit: true })
  })
})

describe('sameTags', () => {
  it('compares in order', () => {
    expect(sameTags(['COFFEE', 'BORED'], ['COFFEE', 'BORED'])).toBe(true)
    expect(sameTags(['COFFEE', 'BORED'], ['BORED', 'COFFEE'])).toBe(false)
    expect(sameTags([], [])).toBe(true)
    expect(sameTags(['COFFEE'], [])).toBe(false)
  })
})
