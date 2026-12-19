import { WidgetTimelineItem } from '@/helpers/widgetSync'
import { TagId, TLogEntry } from '@/types'
import { Platform } from 'react-native'
import { syncWidget } from './widget'

const mockTimeline: { current: { props: Record<string, unknown> }[] } = {
  current: [],
}
const mockUpdateTimeline = jest.fn()
jest.mock('@/widgets/OneMoreWidget', () => ({
  __esModule: true,
  default: {
    getTimeline: jest.fn(() => Promise.resolve(mockTimeline.current)),
    updateTimeline: (entries: unknown) => mockUpdateTimeline(entries),
  },
}))
jest.mock('expo-widgets', () => ({
  addUserInteractionListener: jest.fn(() => ({ remove: jest.fn() })),
}))
jest.mock('@/services/notifications', () => ({
  getNextNotificationTime: jest.fn(() => Promise.resolve(null)),
}))

const mockSettings = { tags: true, ask: true }
jest.mock('@/services/settings', () => ({
  getTagsEnabled: jest.fn(() => Promise.resolve(mockSettings.tags)),
  getQuickTagPromptEnabled: jest.fn(() => Promise.resolve(mockSettings.ask)),
}))

const mockMonth: { current: Record<string, TLogEntry[]> } = { current: {} }
const mockAddLog = jest.fn((_date: Date, _ts: number, _tags?: TagId[]) => Promise.resolve([]))
const mockGetLastMonth = jest.fn(() => Promise.resolve(mockMonth.current))
jest.mock('@/services/storage', () => ({
  getDay: jest.fn(() => Promise.resolve([])),
  addLog: (date: Date, ts: number, tags?: TagId[]) => mockAddLog(date, ts, tags),
  getLastMonth: () => mockGetLastMonth(),
}))

const NOW = new Date(2026, 5, 15, 8, 10)
const DAY = 24 * 60 * 60 * 1000

/** Five COFFEE logs at this time of day on the days before: enough for a guess at 08:10. */
const coffeeMonth = (): Record<string, TLogEntry[]> =>
  Object.fromEntries(
    [1, 2, 3, 4, 5].map((d) => [
      `d${d}`,
      [
        {
          id: `c${d}`,
          ts: NOW.getTime() - d * DAY,
          tags: ['COFFEE'] as TagId[],
        },
      ],
    ]),
  )

const written = (): WidgetTimelineItem[] => mockUpdateTimeline.mock.calls.at(-1)?.[0]

let errorSpy: jest.SpyInstance
let version: jest.SpyInstance

beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] })
  jest.setSystemTime(NOW)
  version = jest.spyOn(Platform, 'Version', 'get').mockReturnValue('17.4')
  mockSettings.tags = true
  mockSettings.ask = true
  mockMonth.current = coffeeMonth()
  mockTimeline.current = []
  errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  expect(errorSpy).not.toHaveBeenCalled() // syncWidget swallows errors; none should happen here
  errorSpy.mockRestore()
  version.mockRestore()
  jest.useRealTimers()
})

describe('syncWidget tag guess', () => {
  it('puts the guess on the timeline when MOOD TAGS and ASK AFTER LOGGING are both on', async () => {
    await syncWidget()
    expect(mockGetLastMonth).toHaveBeenCalledTimes(1)
    const timeline = written()
    expect(timeline).toHaveLength(26) // 25 over 12 hours + midnight
    expect(timeline[0].props.guess).toBe('COFFEE') // 08:10
    expect(timeline[1].props.guess).toBe('COFFEE') // 08:30
    expect(timeline[24].props).not.toHaveProperty('guess')
    expect(timeline[25].props).not.toHaveProperty('guess')
  })

  it.each([
    ['MOOD TAGS off', { tags: false, ask: true }],
    ['ASK AFTER LOGGING off', { tags: true, ask: false }],
  ])('shows no guess with %s, and does not read the month', async (_label, settings) => {
    Object.assign(mockSettings, settings)
    await syncWidget()
    expect(mockGetLastMonth).not.toHaveBeenCalled()
    expect(written().some((i) => 'guess' in i.props)).toBe(false)
  })

  it('shows no guess on iOS 16, where the widget has no button', async () => {
    version.mockReturnValue('16.7')
    await syncWidget()
    expect(written().some((i) => 'guess' in i.props)).toBe(false)
  })
})

describe('syncWidget merge', () => {
  it('saves a guessed tap with its tag and a plain tap untagged', async () => {
    const guessed = NOW.getTime() - 20 * 60 * 1000
    const plain = NOW.getTime() - 10 * 60 * 1000
    mockTimeline.current = [
      {
        props: {
          pendingTs: [guessed],
          pendingGuesses: { [String(guessed)]: 'COFFEE' },
        },
      },
      {
        props: {
          pendingTs: [guessed, plain],
          pendingGuesses: { [String(guessed)]: 'COFFEE' },
        },
      },
    ]
    await syncWidget()
    expect(mockAddLog.mock.calls).toEqual([
      [new Date(guessed), guessed, ['COFFEE']],
      [new Date(plain), plain, undefined],
    ])
  })

  it('merges taps from an old timeline without pendingGuesses untagged', async () => {
    const ts = NOW.getTime() - 5 * 60 * 1000
    mockTimeline.current = [{ props: { todayCount: 1, lastLoggedAt: ts, pendingTs: [ts] } }]
    await syncWidget()
    expect(mockAddLog.mock.calls).toEqual([[new Date(ts), ts, undefined]])
  })
})
