// Home screen quick-tag wiring: what onDone and SKIP write. Lives outside src/app so expo-router
// does not treat it as a route. Everything except the screen's own logic is stubbed.
import HomeScreen from '@/app/index'
import { setTags } from '@/services/storage'
import { QuickTagSheetProps, SmokeButtonProps, TagId, TLogEntry, UseSmokeLoggerProps } from '@/types'
import React from 'react'
import { act, create } from 'react-test-renderer'

const mockSheet: { props?: QuickTagSheetProps } = {}
const mockLogger: { props?: UseSmokeLoggerProps } = {}
const mockButton: { props?: SmokeButtonProps } = {}
const mockHandleSmoke = jest.fn((_tags?: TagId[]) => Promise.resolve())
// What the settings and the tag guess return; each test can change them.
const mockState = { tagsEnabled: true, quickPrompt: true, guess: null as TagId | null }
const mockUseTagGuess = jest.fn((enabled: boolean) => (enabled ? mockState.guess : null))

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
jest.mock('@/components/SmokeButton', () => ({
  __esModule: true,
  default: (props: SmokeButtonProps) => {
    mockButton.props = props
    return null
  },
}))
jest.mock('@/hooks/useSmokeLogger', () => ({
  __esModule: true,
  default: (props: UseSmokeLoggerProps) => {
    mockLogger.props = props
    return { nudge: 'GO ON THEN.', handleSmoke: mockHandleSmoke }
  },
}))
jest.mock('@/hooks/useTodayTimes', () => {
  const entries: TLogEntry[] = []
  return { __esModule: true, default: () => ({ entries, setEntries: jest.fn() }) }
})
jest.mock('@/hooks/useTagsEnabled', () => ({ __esModule: true, default: () => ({ enabled: mockState.tagsEnabled }) }))
jest.mock('@/hooks/useQuickTagPromptEnabled', () => ({ __esModule: true, default: () => ({ enabled: mockState.quickPrompt, setEnabled: jest.fn() }) }))
jest.mock('@/hooks/useTagGuess', () => ({ __esModule: true, default: (enabled: boolean) => mockUseTagGuess(enabled) }))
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

beforeEach(() => {
  jest.clearAllMocks()
  mockState.tagsEnabled = true
  mockState.quickPrompt = true
  mockState.guess = null
})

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

describe('HomeScreen tag guess', () => {
  const render = async () => {
    await act(async () => {
      create(<HomeScreen />)
    })
  }
  const pressButton = async () => {
    await act(async () => {
      await mockButton.props!.onPress()
    })
  }

  it('shows the guess on the button and logs exactly [guess]', async () => {
    mockState.guess = 'COFFEE'
    await render()
    expect(mockUseTagGuess).toHaveBeenLastCalledWith(true)
    expect(mockButton.props!.guess).toBe('COFFEE')

    await pressButton()
    expect(mockHandleSmoke).toHaveBeenCalledWith(['COFFEE'])
  })

  it('opens the sheet with the guess already on and labelled', async () => {
    mockState.guess = 'COFFEE'
    await render()
    await pressButton()
    // The logger hands back the new entry, saved with the guess.
    await act(async () => {
      mockLogger.props!.onSmoked([{ id: 'n', ts: 5000, tags: ['COFFEE'] }])
    })
    expect(mockSheet.props!.visible).toBe(true)
    expect(mockSheet.props!.initialTags).toEqual(['COFFEE'])
    expect(mockSheet.props!.guessedTag).toBe('COFFEE')
  })

  it('SKIP after a guess saves []', async () => {
    mockState.guess = 'COFFEE'
    await render()
    await pressButton()
    await act(async () => {
      mockLogger.props!.onSmoked([{ id: 'n', ts: 5000, tags: ['COFFEE'] }])
    })
    await act(async () => {
      mockSheet.props!.onSkip()
    })
    expect(setTags).toHaveBeenCalledWith(new Date(5000), 'n', [])
  })

  it('DONE with the guess left on writes nothing more', async () => {
    mockState.guess = 'COFFEE'
    await render()
    await pressButton()
    await act(async () => {
      mockLogger.props!.onSmoked([{ id: 'n', ts: 5000, tags: ['COFFEE'] }])
    })
    await act(async () => {
      await mockSheet.props!.onDone(['COFFEE'])
    })
    expect(setTags).not.toHaveBeenCalled()
  })

  it('with no guess the button shows ONE MORE and the log is untagged', async () => {
    await render()
    expect(mockButton.props!.guess).toBeNull()
    await pressButton()
    expect(mockHandleSmoke).toHaveBeenCalledWith(undefined)
  })

  it('with ASK AFTER LOGGING off: no guess and an untagged log', async () => {
    mockState.quickPrompt = false
    mockState.guess = 'COFFEE'
    await render()
    expect(mockUseTagGuess).toHaveBeenLastCalledWith(false)
    expect(mockButton.props!.guess).toBeNull()
    await pressButton()
    expect(mockHandleSmoke).toHaveBeenCalledWith(undefined)
  })

  it('with tags disabled: no guess and an untagged log', async () => {
    mockState.tagsEnabled = false
    mockState.guess = 'COFFEE'
    await render()
    expect(mockUseTagGuess).toHaveBeenLastCalledWith(false)
    expect(mockButton.props!.guess).toBeNull()
    await pressButton()
    expect(mockHandleSmoke).toHaveBeenCalledWith(undefined)
  })
})
