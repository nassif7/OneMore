// Home screen quick-tag wiring: what onDone and SKIP write. Lives outside src/app so expo-router
// does not treat it as a route. Everything except the screen's own logic is stubbed.
import HomeScreen from '@/app/index'
import { setTags } from '@/services/storage'
import { QuickTagSheetProps, TLogEntry, UseSmokeLoggerProps } from '@/types'
import React from 'react'
import { act, create } from 'react-test-renderer'

const mockSheet: { props?: QuickTagSheetProps } = {}
const mockLogger: { props?: UseSmokeLoggerProps } = {}

jest.mock('@/components', () => ({
  BottomNav: () => null,
  ScreenHeader: () => null,
  QuickTagSheet: (props: QuickTagSheetProps) => {
    mockSheet.props = props
    return null
  },
}))
jest.mock('@/components/CounterBlock', () => ({ __esModule: true, default: () => null }))
jest.mock('@/components/NudgeBox', () => ({ __esModule: true, default: () => null }))
jest.mock('@/components/SmokeButton', () => ({ __esModule: true, default: () => null }))
jest.mock('@/hooks/useSmokeLogger', () => ({
  __esModule: true,
  default: (props: UseSmokeLoggerProps) => {
    mockLogger.props = props
    return { nudge: 'GO ON THEN.', handleSmoke: jest.fn() }
  },
}))
jest.mock('@/hooks/useTodayTimes', () => {
  const entries: TLogEntry[] = []
  return { __esModule: true, default: () => ({ entries, setEntries: jest.fn() }) }
})
jest.mock('@/hooks/useTagsEnabled', () => ({ __esModule: true, default: () => ({ enabled: true }) }))
jest.mock('@/hooks/useQuickTagPromptEnabled', () => ({ __esModule: true, default: () => ({ enabled: true, setEnabled: jest.fn() }) }))
jest.mock('@/services/notifications', () => ({ getNextNotificationTime: () => Promise.resolve(null) }))
jest.mock('@/services/settings', () => ({ getSkipNudgeShown: () => Promise.resolve(true), setSkipNudgeShown: () => Promise.resolve() }))
jest.mock('@/services/stats', () => ({ getAvgGap: () => 'N/A', getTimeSinceLast: () => '' }))
jest.mock('@/services/storage', () => ({ setTags: jest.fn(() => Promise.resolve([])) }))
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }))

const renderAndLog = async (entry: TLogEntry) => {
  await act(async () => {
    create(<HomeScreen />)
  })
  await act(async () => {
    mockLogger.props!.onSmoked([entry])
  })
  expect(mockSheet.props!.visible).toBe(true)
}

beforeEach(() => jest.clearAllMocks())

describe('HomeScreen quick tag sheet', () => {
  it('opens with the logged entry tags as initialTags', async () => {
    await renderAndLog({ id: 'a', ts: 1000, tags: ['COFFEE'] })
    expect(mockSheet.props!.initialTags).toEqual(['COFFEE'])
  })

  it('DONE with an unchanged selection writes nothing, then closes', async () => {
    await renderAndLog({ id: 'a', ts: 1000, tags: ['COFFEE', 'BORED'] })
    await act(async () => {
      await mockSheet.props!.onDone(['COFFEE', 'BORED'])
    })
    expect(setTags).not.toHaveBeenCalled()
    expect(mockSheet.props!.visible).toBe(false)
  })

  it('DONE with a changed selection writes it, then closes', async () => {
    await renderAndLog({ id: 'a', ts: 1000 })
    await act(async () => {
      await mockSheet.props!.onDone(['STRESSED', 'COFFEE'])
    })
    expect(setTags).toHaveBeenCalledWith(new Date(1000), 'a', ['STRESSED', 'COFFEE'])
    expect(mockSheet.props!.visible).toBe(false)
  })

  it('compares in order: the same tags reordered count as a change', async () => {
    await renderAndLog({ id: 'a', ts: 1000, tags: ['COFFEE', 'BORED'] })
    await act(async () => {
      await mockSheet.props!.onDone(['BORED', 'COFFEE'])
    })
    expect(setTags).toHaveBeenCalledWith(new Date(1000), 'a', ['BORED', 'COFFEE'])
  })

  it('DONE with nothing picked on an untagged entry writes nothing', async () => {
    await renderAndLog({ id: 'a', ts: 1000 })
    await act(async () => {
      await mockSheet.props!.onDone([])
    })
    expect(setTags).not.toHaveBeenCalled()
  })

  it('SKIP saves [] for an entry that has tags', async () => {
    await renderAndLog({ id: 'a', ts: 1000, tags: ['COFFEE'] })
    await act(async () => {
      mockSheet.props!.onSkip()
    })
    expect(setTags).toHaveBeenCalledWith(new Date(1000), 'a', [])
  })

  it('SKIP on an untagged entry has nothing new to save', async () => {
    await renderAndLog({ id: 'a', ts: 1000 })
    await act(async () => {
      mockSheet.props!.onSkip()
    })
    expect(setTags).not.toHaveBeenCalled()
  })
})
