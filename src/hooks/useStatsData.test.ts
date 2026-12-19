import { TLogEntry } from '@/types'
import { getTagBreakdown } from './useStatsData'

jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }))
jest.mock('expo-notifications', () => ({}))

const entry = (id: string, tags?: TLogEntry['tags']): TLogEntry => (tags ? { id, ts: 0, tags } : { id, ts: 0 })
const countOf = (breakdown: ReturnType<typeof getTagBreakdown>, tag: string) => breakdown.find((t) => t.tag === tag)!

describe('getTagBreakdown', () => {
  it('counts a 2-tag entry once for each tag, with pct relative to total cigarettes', () => {
    const breakdown = getTagBreakdown({
      '2024-01-15': [entry('a', ['COFFEE', 'STRESSED']), entry('b', ['COFFEE']), entry('c'), entry('d')],
    })

    expect(countOf(breakdown, 'COFFEE')).toEqual({ tag: 'COFFEE', count: 2, pct: 50 })
    expect(countOf(breakdown, 'STRESSED')).toEqual({ tag: 'STRESSED', count: 1, pct: 25 })
    expect(countOf(breakdown, 'BORED')).toEqual({ tag: 'BORED', count: 0, pct: 0 })
  })

  it('matches the single-tag behaviour across days, sorted by count', () => {
    const breakdown = getTagBreakdown({
      '2024-01-14': [entry('a', ['BORED'])],
      '2024-01-15': [entry('b', ['BORED']), entry('c', ['SOCIAL'])],
    })

    expect(breakdown[0]).toEqual({ tag: 'BORED', count: 2, pct: 67 })
    expect(breakdown[1]).toEqual({ tag: 'SOCIAL', count: 1, pct: 33 })
  })

  it('is all zeros with no entries', () => {
    expect(getTagBreakdown({}).every((t) => t.count === 0 && t.pct === 0)).toBe(true)
  })
})
