import { generateEntryId, normalizeTags, parseEntries, serializeEntries } from './entries'

describe('parseEntries', () => {
  it('returns [] for null', () => {
    expect(parseEntries(null)).toEqual([])
  })

  it('returns [] for malformed JSON', () => {
    expect(parseEntries('not json{')).toEqual([])
  })

  it('returns [] for valid JSON that is not an array', () => {
    expect(parseEntries('{}')).toEqual([])
  })

  it('normalizes legacy bare-number entries, deriving id from timestamp', () => {
    expect(parseEntries('[1000, 2000]')).toEqual([
      { id: '1000', ts: 1000 },
      { id: '2000', ts: 2000 },
    ])
  })

  it('passes through current-shape entries, including tags', () => {
    const json = JSON.stringify([{ id: 'a', ts: 1000, tags: ['BORED', 'COFFEE'] }])
    expect(parseEntries(json)).toEqual([{ id: 'a', ts: 1000, tags: ['BORED', 'COFFEE'] }])
  })

  it('reads a legacy single {tag} as {tags: [tag]}', () => {
    const result = parseEntries(JSON.stringify([{ id: 'a', ts: 1000, tag: 'BORED' }]))
    expect(result).toEqual([{ id: 'a', ts: 1000, tags: ['BORED'] }])
    expect('tag' in result[0]).toBe(false)
  })

  it('prefers tags over a legacy tag when both are present', () => {
    const json = JSON.stringify([{ id: 'a', ts: 1000, tag: 'BORED', tags: ['COFFEE'] }])
    expect(parseEntries(json)).toEqual([{ id: 'a', ts: 1000, tags: ['COFFEE'] }])
  })

  it('passes through current-shape entries with no tag key unchanged', () => {
    const json = JSON.stringify([{ id: 'a', ts: 1000 }])
    const result = parseEntries(json)
    expect(result).toEqual([{ id: 'a', ts: 1000 }])
    expect('tags' in result[0]).toBe(false)
  })

  it('drops an invalid legacy tag but keeps the entry', () => {
    const json = JSON.stringify([{ id: 'a', ts: 1000, tag: 'NOT_A_TAG' }])
    const result = parseEntries(json)
    expect(result).toEqual([{ id: 'a', ts: 1000 }])
    expect('tags' in result[0]).toBe(false)
  })

  it('cleans invalid, duplicate and extra tags', () => {
    const json = JSON.stringify([{ id: 'a', ts: 1000, tags: ['NOPE', 'COFFEE', 'COFFEE', 42, 'BORED', 'SOCIAL'] }])
    expect(parseEntries(json)).toEqual([{ id: 'a', ts: 1000, tags: ['COFFEE', 'BORED'] }])
  })

  it('sets no tags key when the tags list is empty or entirely invalid', () => {
    const json = JSON.stringify([
      { id: 'a', ts: 1000, tags: [] },
      { id: 'b', ts: 2000, tags: ['NOPE'] },
    ])
    const result = parseEntries(json)
    expect(result).toEqual([
      { id: 'a', ts: 1000 },
      { id: 'b', ts: 2000 },
    ])
    expect(result.some((e) => 'tags' in e)).toBe(false)
  })

  it('normalizes a mixed day of legacy numbers, old {tag} and new {tags} entries in one call, in stored order', () => {
    const json = JSON.stringify([3000, { id: 'a', ts: 1000, tag: 'BORED' }, { id: 'b', ts: 2000, tags: ['COFFEE', 'SOCIAL'] }])
    expect(parseEntries(json)).toEqual([
      { id: '3000', ts: 3000 },
      { id: 'a', ts: 1000, tags: ['BORED'] },
      { id: 'b', ts: 2000, tags: ['COFFEE', 'SOCIAL'] },
    ])
  })

  it('drops malformed elements but keeps valid siblings', () => {
    const json = JSON.stringify([{ foo: 'bar' }, { id: 'a', ts: 2000 }])
    expect(parseEntries(json)).toEqual([{ id: 'a', ts: 2000 }])
  })
})

describe('normalizeTags', () => {
  it('keeps valid tags in order', () => {
    expect(normalizeTags(['STRESSED', 'COFFEE'])).toEqual(['STRESSED', 'COFFEE'])
  })

  it('drops invalid values and duplicates', () => {
    expect(normalizeTags(['COFFEE', 'NOPE', null, 'COFFEE', 7])).toEqual(['COFFEE'])
  })

  it('keeps at most MAX_TAGS (2)', () => {
    expect(normalizeTags(['COFFEE', 'BORED', 'SOCIAL'])).toEqual(['COFFEE', 'BORED'])
  })

  it('counts the limit after removing duplicates', () => {
    expect(normalizeTags(['COFFEE', 'COFFEE', 'BORED'])).toEqual(['COFFEE', 'BORED'])
  })

  it('returns [] for anything that is not an array', () => {
    expect(normalizeTags(undefined)).toEqual([])
    expect(normalizeTags('COFFEE')).toEqual([])
    expect(normalizeTags({ 0: 'COFFEE' })).toEqual([])
  })
})

describe('serializeEntries', () => {
  it('round-trips through parseEntries', () => {
    const entries = [{ id: 'a', ts: 1000, tags: ['COFFEE' as const, 'BORED' as const] }]
    expect(parseEntries(serializeEntries(entries))).toEqual(entries)
  })
})

describe('generateEntryId', () => {
  it('generates distinct ids across calls', () => {
    expect(generateEntryId()).not.toBe(generateEntryId())
  })
})
