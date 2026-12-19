import { getLastMonth } from '@/services/storage'
import { TagId, TLogEntry } from '@/types'
import React, { useEffect } from 'react'
import { act, create } from 'react-test-renderer'
import useTagGuess from './useTagGuess'

// Focus effects run like plain effects here: the screen is "focused" while mounted.
const mockUseEffect = React.useEffect
jest.mock('expo-router', () => ({ useFocusEffect: (cb: () => void | (() => void)) => mockUseEffect(cb, [cb]) }))
jest.mock('@/services/storage', () => ({ getLastMonth: jest.fn() }))

const mockGetLastMonth = getLastMonth as jest.Mock

/** Five COFFEE entries at the current time of day on the five previous days: enough for a guess. */
const coffeeMonth = (): Record<string, TLogEntry[]> => {
  const out: Record<string, TLogEntry[]> = {}
  for (let d = 1; d <= 5; d++) {
    const ts = Date.now() - d * 24 * 60 * 60 * 1000
    out[`day${d}`] = [{ id: `c${d}`, ts, tags: ['COFFEE'] }]
  }
  return out
}

let result: TagId | null = null
function Probe({ enabled, today }: { enabled: boolean; today: TLogEntry[] }) {
  const guess = useTagGuess(enabled, today)
  useEffect(() => {
    result = guess
  })
  return null
}

const TODAY: TLogEntry[] = []

beforeEach(() => {
  jest.clearAllMocks()
  result = null
})

describe('useTagGuess', () => {
  it('returns the guess from the last month of logs', async () => {
    mockGetLastMonth.mockResolvedValue(coffeeMonth())
    await act(async () => {
      create(<Probe enabled today={TODAY} />)
    })
    expect(mockGetLastMonth).toHaveBeenCalledTimes(1)
    expect(result).toBe('COFFEE')
  })

  it('does no work and returns null when disabled', async () => {
    mockGetLastMonth.mockResolvedValue(coffeeMonth())
    await act(async () => {
      create(<Probe enabled={false} today={TODAY} />)
    })
    expect(mockGetLastMonth).not.toHaveBeenCalled()
    expect(result).toBeNull()
  })

  it('logs and returns null on a storage error', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {})
    mockGetLastMonth.mockRejectedValue(new Error('boom'))
    await act(async () => {
      create(<Probe enabled today={TODAY} />)
    })
    expect(result).toBeNull()
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })

  it("recomputes when today's entries change, counting an entry only once", async () => {
    mockGetLastMonth.mockResolvedValue({})
    let tree!: ReturnType<typeof create>
    await act(async () => {
      tree = create(<Probe enabled today={TODAY} />)
    })
    expect(result).toBeNull()

    // A widget sync or log brings in today's entries; storage now has them too (same ids).
    const month = coffeeMonth()
    const today = Object.values(month).flat()
    mockGetLastMonth.mockResolvedValue(month)
    await act(async () => {
      tree.update(<Probe enabled today={today} />)
    })
    expect(mockGetLastMonth).toHaveBeenCalledTimes(2)
    expect(result).toBe('COFFEE')
  })

  it('refreshes every 5 minutes', async () => {
    jest.useFakeTimers()
    mockGetLastMonth.mockResolvedValue({})
    await act(async () => {
      create(<Probe enabled today={TODAY} />)
    })
    expect(mockGetLastMonth).toHaveBeenCalledTimes(1)
    await act(async () => {
      jest.advanceTimersByTime(5 * 60 * 1000)
    })
    expect(mockGetLastMonth).toHaveBeenCalledTimes(2)
    jest.useRealTimers()
  })
})
