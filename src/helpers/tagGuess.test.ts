import { TagId, TLogEntry } from '@/types'
import { guessTag } from './tagGuess'

// "now" is 2024-03-20 08:00 local time. Entries are placed N days back at a given local time.
const NOW = new Date(2024, 2, 20, 8, 0, 0, 0)

let seq = 0
const at = (daysAgo: number, hours: number, minutes = 0, tags?: TagId[]): TLogEntry => {
  const d = new Date(2024, 2, 20 - daysAgo, hours, minutes, 0, 0)
  seq += 1
  return tags ? { id: `e${seq}`, ts: d.getTime(), tags } : { id: `e${seq}`, ts: d.getTime() }
}

/** `n` entries at 08:00 on days 1..n ago, all with `tags`. */
const days = (n: number, tags: TagId[], start = 1): TLogEntry[] => Array.from({ length: n }, (_, i) => at(start + i, 8, 0, tags))

describe('guessTag', () => {
  it('returns null with fewer than 5 tagged entries in the window', () => {
    expect(guessTag(days(4, ['COFFEE']), NOW)).toBeNull()
  })

  it('returns the tag with 5 tagged entries all agreeing', () => {
    expect(guessTag(days(5, ['COFFEE']), NOW)).toBe('COFFEE')
  })

  it('returns null when the top tag is on exactly half', () => {
    const entries = [...days(3, ['COFFEE']), ...days(3, ['STRESSED'], 4)]
    expect(guessTag(entries, NOW)).toBeNull()
  })

  it('returns the tag when it is on more than half', () => {
    const entries = [...days(4, ['COFFEE']), ...days(3, ['STRESSED'], 5)]
    expect(guessTag(entries, NOW)).toBe('COFFEE')
  })

  it('includes entries exactly 60 minutes either side, excludes 61', () => {
    const inside = [at(1, 7, 0, ['COFFEE']), at(2, 9, 0, ['COFFEE']), at(3, 7, 0, ['COFFEE']), at(4, 9, 0, ['COFFEE']), at(5, 8, 0, ['COFFEE'])]
    expect(guessTag(inside, NOW)).toBe('COFFEE')

    const outside = [at(1, 6, 59, ['COFFEE']), at(2, 9, 1, ['COFFEE']), at(3, 6, 59, ['COFFEE']), at(4, 9, 1, ['COFFEE']), at(5, 8, 0, ['COFFEE'])]
    expect(guessTag(outside, NOW)).toBeNull()
  })

  it('wraps around midnight: late-night entries count for a just-after-midnight now', () => {
    const now = new Date(2024, 2, 20, 0, 20)
    const entries = [1, 2, 3, 4, 5].map((d) => at(d, 23, 30, ['LATE_NIGHT']))
    expect(guessTag(entries, now)).toBe('LATE_NIGHT')
  })

  it('wraps around midnight the other way: just-after-midnight entries count for a late now', () => {
    const now = new Date(2024, 2, 20, 23, 30)
    const entries = [1, 2, 3, 4, 5].map((d) => at(d, 0, 20, ['LATE_NIGHT']))
    expect(guessTag(entries, now)).toBe('LATE_NIGHT')
  })

  it('does not wrap wider than 60 minutes across midnight', () => {
    const now = new Date(2024, 2, 20, 0, 20)
    const entries = [1, 2, 3, 4, 5].map((d) => at(d, 23, 19, ['LATE_NIGHT']))
    expect(guessTag(entries, now)).toBeNull()
  })

  it('ignores entries older than 28 days', () => {
    const entries = [...days(4, ['COFFEE']), at(29, 8, 0, ['COFFEE']), at(40, 8, 0, ['COFFEE'])]
    expect(guessTag(entries, NOW)).toBeNull()
    expect(guessTag([...days(4, ['COFFEE']), at(28, 8, 0, ['COFFEE'])], NOW)).toBe('COFFEE')
  })

  it('ignores entries at or after now', () => {
    const future = [at(0, 8, 0, ['COFFEE']), at(0, 8, 30, ['COFFEE']), at(-1, 8, 0, ['COFFEE'])]
    expect(guessTag([...days(4, ['COFFEE']), ...future], NOW)).toBeNull()
  })

  it('ignores untagged entries, both for the minimum and for the majority', () => {
    const untagged = [1, 2, 3, 4, 5, 6].map((d) => at(d, 8, 0))
    expect(guessTag([...untagged, ...days(4, ['COFFEE'], 7)], NOW)).toBeNull()
    expect(guessTag([...untagged, ...days(5, ['COFFEE'], 7)], NOW)).toBe('COFFEE')
  })

  it('counts a 2-tag entry once for each tag', () => {
    // 5 tagged entries: STRESSED is on 3 (only via 2-tag entries), COFFEE on 2.
    const entries = [at(1, 8, 0, ['COFFEE', 'STRESSED']), at(2, 8, 0, ['STRESSED', 'COFFEE']), at(3, 8, 0, ['STRESSED']), at(4, 8, 0, ['BORED']), at(5, 8, 0, ['SOCIAL'])]
    expect(guessTag(entries, NOW)).toBe('STRESSED')
  })

  it('a second tag does not inflate the tagged-entry count', () => {
    // 4 entries with two tags each is still only 4 tagged entries.
    expect(guessTag(days(4, ['COFFEE', 'STRESSED']), NOW)).toBeNull()
  })

  it('breaks a tie for the top deterministically, by TAGS order', () => {
    expect(guessTag(days(5, ['STRESSED', 'COFFEE']), NOW)).toBe('COFFEE')
  })

  it('returns null with no entries', () => {
    expect(guessTag([], NOW)).toBeNull()
  })
})
