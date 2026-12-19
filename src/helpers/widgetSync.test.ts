import { TagId, TLogEntry } from '@/types'
import {
  buildSnapshot,
  buildTimeline,
  carryForward,
  collectPending,
  collectPendingGuesses,
  mergePending,
  startOfNextDay,
  stripNulls,
  timelineDates,
  widgetCount,
  widgetLast,
  WidgetProps,
  WidgetTimelineItem,
} from './widgetSync'

const at = (h: number, m = 0, day = 15) => new Date(2026, 5, day, h, m, 0, 0)
const e = (ts: number): TLogEntry => ({ id: String(ts), ts })
const midnightOf = (timeline: WidgetTimelineItem[], now: Date) => {
  const item = timeline.find((i) => i.date.getTime() === startOfNextDay(now).getTime())
  if (!item) throw new Error('no midnight entry')
  return item
}

/**
 * What a widget press does: the widget's onPress returns the new queue (plus the guess, if one
 * showed), and the patched runtime merges it into the entry on screen and every later entry.
 */
const press = (timeline: { props: WidgetProps }[], index: number, ts: number): { props: WidgetProps }[] => {
  const on = timeline[index].props
  const pendingGuesses = on.guess ? { ...on.pendingGuesses, [String(ts)]: on.guess } : on.pendingGuesses
  const newProps = pendingGuesses ? { pendingTs: [...on.pendingTs, ts], pendingGuesses } : { pendingTs: [...on.pendingTs, ts] }
  return timeline.map((item, i) => (i >= index ? { ...item, props: { ...item.props, ...newProps } } : item))
}

/** Index of the entry WidgetKit shows at `time`: the latest one whose date is not after it. */
const onScreen = (timeline: WidgetTimelineItem[], time: Date) => timeline.filter((i) => i.date.getTime() <= time.getTime()).length - 1

describe('buildSnapshot', () => {
  it('counts today entries and tracks the latest', () => {
    const now = at(12)
    const snap = buildSnapshot([e(at(8).getTime()), e(at(10).getTime())], [], now)
    expect(snap).toMatchObject({
      baseCount: 2,
      dayStart: at(0).getTime(),
      lastLoggedAt: at(10).getTime(),
      pendingTs: [],
      interactive: true,
    })
    expect(widgetCount(snap)).toBe(2)
  })

  it('is empty with no entries', () => {
    const snap = buildSnapshot([], [], at(12))
    expect(snap).toMatchObject({
      baseCount: 0,
      lastLoggedAt: null,
      pendingTs: [],
      interactive: true,
    })
    expect(widgetCount(snap)).toBe(0)
    expect(widgetLast(snap)).toBeNull()
  })

  it('counts pending taps from today once, even if also stored', () => {
    const ts = at(11).getTime()
    const both = buildSnapshot([e(ts)], [ts], at(12))
    expect(widgetCount(both)).toBe(1)
    expect(both.pendingTs).toEqual([]) // already stored, so no longer queued
    const pendingOnly = buildSnapshot([], [ts], at(12))
    expect(widgetCount(pendingOnly)).toBe(1)
    expect(widgetLast(pendingOnly)).toBe(ts)
  })

  it('does not count pending taps from another day', () => {
    expect(widgetCount(buildSnapshot([], [at(23, 50, 14).getTime()], at(12)))).toBe(0)
  })

  it('handles untagged and tagged entries alike', () => {
    const tagged: TLogEntry = {
      id: 'x',
      ts: at(9).getTime(),
      tags: ['COFFEE'],
    }
    expect(widgetCount(buildSnapshot([tagged, e(at(10).getTime())], [], at(12)))).toBe(2)
  })

  it('keeps the guesses of still-pending taps only', () => {
    const a = at(11).getTime()
    const b = at(11, 30).getTime()
    const snap = buildSnapshot([e(a)], [a, b], at(12), {
      pendingGuesses: { [String(a)]: 'COFFEE', [String(b)]: 'STRESSED' },
    })
    expect(snap.pendingTs).toEqual([b])
    expect(snap.pendingGuesses).toEqual({ [String(b)]: 'STRESSED' })
    expect(buildSnapshot([], [], at(12))).not.toHaveProperty('pendingGuesses')
  })
})

describe('dashboard extras', () => {
  it("shows today's average gap and keeps the nudge fields", () => {
    const snap = buildSnapshot([e(at(9).getTime()), e(at(9, 36).getTime())], [], at(12), { nextAt: at(13).getTime(), line: 'GO ON THEN.' })
    expect(snap).toMatchObject({
      avgGapLabel: '36m',
      nextAt: at(13).getTime(),
      line: 'GO ON THEN.',
    })
  })

  it('has the N/A gap label and no nudge time by default', () => {
    expect(buildSnapshot([], [], at(12))).toMatchObject({
      avgGapLabel: 'N/A',
      nextAt: null,
      line: '',
    })
  })

  it('drops a nudge time that is before midnight on the midnight entry, keeps one after', () => {
    const now = at(18)
    const before = buildTimeline(buildSnapshot([], [], now, { nextAt: at(20).getTime() }), now)
    expect(before[0].props.nextAt).toBe(at(20).getTime())
    expect(midnightOf(before, now).props.nextAt).toBeNull()
    const after = buildTimeline(buildSnapshot([], [], now, { nextAt: at(8, 0, 16).getTime() }), now)
    expect(midnightOf(after, now).props.nextAt).toBe(at(8, 0, 16).getTime())
  })
})

describe('buildTimeline', () => {
  it('carries interactive=false across midnight', () => {
    const now = at(18)
    expect(midnightOf(buildTimeline(buildSnapshot([], [], now, { interactive: false }), now), now).props.interactive).toBe(false)
  })

  it('adds a midnight entry that resets the count but keeps lastLoggedAt', () => {
    const now = at(18)
    const snap = buildSnapshot([e(at(16).getTime()), e(at(17).getTime())], [], now)
    expect(snap.avgGapLabel).toBe('1h 0m')
    const timeline = buildTimeline(snap, now)
    expect(timeline[0].props).toEqual(snap)
    const midnight = midnightOf(timeline, now)
    expect(midnight.date.getHours()).toBe(0)
    expect(midnight.props).toMatchObject({
      baseCount: 0,
      dayStart: at(0, 0, 16).getTime(),
      avgGapLabel: 'N/A',
      lastLoggedAt: at(17).getTime(),
      pendingTs: [],
      interactive: true,
    })
    expect(widgetCount(midnight.props)).toBe(0)
  })

  it('has 25 entries over 12 hours: now, then every :00 and :30', () => {
    const now = new Date(2026, 5, 15, 14, 10, 25, 300)
    const timeline = buildTimeline(buildSnapshot([], [], now), now)
    expect(timeline).toHaveLength(25) // midnight is inside the window
    expect(timeline[1].date).toEqual(at(14, 30))
    expect(timeline[24].date).toEqual(at(2, 0, 16))
  })

  it('adds a midnight entry after the 25 when midnight is more than 12 hours away', () => {
    const now = new Date(2026, 5, 15, 8, 10, 25, 300)
    const timeline = buildTimeline(buildSnapshot([e(at(8).getTime())], [], now), now, () => 'COFFEE')
    expect(timeline).toHaveLength(26)
    expect(timeline[25].date).toEqual(startOfNextDay(now))
    expect(timeline[25].props).toMatchObject({ baseCount: 0, dayStart: at(0, 0, 16).getTime(), lastLoggedAt: at(8).getTime() })
    expect(timeline[25].props).not.toHaveProperty('guess')
    expect(timeline[24].props).not.toHaveProperty('guess') // last of the 12 hours (20:00) has none either
    expect(timeline[23].props.guess).toBe('COFFEE')
  })

  it('places the window entries every 30 minutes on the clock', () => {
    const now = new Date(2026, 5, 15, 8, 10, 25, 300)
    const timeline = buildTimeline(buildSnapshot([], [], now), now).slice(0, 25)
    expect(timeline[0].date).toBe(now)
    expect(timeline[1].date).toEqual(at(8, 30))
    for (let i = 2; i < timeline.length; i++) expect(timeline[i].date.getTime() - timeline[i - 1].date.getTime()).toBe(30 * 60 * 1000)
    expect(timeline[24].date).toEqual(at(20, 0))
    expect(timeline[24].date.getTime()).toBeLessThanOrEqual(now.getTime() + 12 * 60 * 60 * 1000)
  })

  it('also has 25 entries when now is exactly on a half hour', () => {
    const dates = timelineDates(at(8, 30))
    expect(dates).toHaveLength(25)
    expect(dates[1]).toEqual(at(9, 0))
    expect(dates[24]).toEqual(at(20, 30))
  })

  it('gives each entry the guess for its own time, and the last entry none', () => {
    const now = at(8, 10)
    const asked: number[] = []
    const guessAt = (d: Date): TagId | null => {
      asked.push(d.getTime())
      return d.getHours() < 10 ? 'COFFEE' : d.getHours() < 14 ? null : 'AFTER_MEAL'
    }
    const timeline = buildTimeline(buildSnapshot([], [], now), now, guessAt).slice(0, 25) // + midnight, checked above
    expect(asked).toEqual(timeline.slice(0, -1).map((i) => i.date.getTime()))
    expect(timeline[0].props.guess).toBe('COFFEE') // 08:10
    expect(timeline[3].props.guess).toBe('COFFEE') // 09:30
    expect(timeline[4].props).not.toHaveProperty('guess') // 10:00, no guess
    expect(timeline[12].props.guess).toBe('AFTER_MEAL') // 14:00
    expect(timeline[24].props).not.toHaveProperty('guess') // last entry
  })

  it('has no guess without guessAt', () => {
    const timeline = buildTimeline(buildSnapshot([], [], at(8)), at(8))
    expect(timeline.every((i) => !('guess' in i.props))).toBe(true)
  })

  it('gives next-day entries baseCount 0, their own dayStart and no gap; same-day entries keep today', () => {
    const now = at(20, 0)
    const snap = buildSnapshot([e(at(9).getTime()), e(at(10).getTime())], [], now)
    const timeline = buildTimeline(snap, now)
    for (const { date, props } of timeline) {
      if (date.getDate() === 15)
        expect(props).toMatchObject({
          baseCount: 2,
          dayStart: at(0).getTime(),
          avgGapLabel: '1h 0m',
        })
      else
        expect(props).toMatchObject({
          baseCount: 0,
          dayStart: at(0, 0, 16).getTime(),
          avgGapLabel: 'N/A',
        })
    }
    expect(timeline.filter((i) => i.date.getDate() === 16)).toHaveLength(17) // 00:00 … 08:00
  })
})

describe('midnight transition does not lose taps', () => {
  it('recovers a 23:50 tap held on the pre-midnight entry and files it under yesterday', () => {
    const now = at(23, 40)
    // The widget applies +1 at 23:50 to the entry on screen (index 0) and every later entry.
    const tap = at(23, 50).getTime()
    const afterTap = press(buildTimeline(buildSnapshot([], [], now), now), 0, tap)

    // At 00:05 the widget shows the midnight entry, but the app reads every entry.
    const pending = collectPending(afterTap)
    expect(pending).toEqual([tap])

    const adds = mergePending(pending, {})
    expect(adds).toEqual([{ dateStr: '2026-06-15', ts: tap }])

    // Today (the 16th) must not include yesterday's tap.
    expect(widgetCount(buildSnapshot([], pending, at(0, 5, 16)))).toBe(0)
  })

  it('counts a 23:50 tap on the 15th, then shows 0 from midnight with "last" still at 23:50', () => {
    const now = at(23, 40)
    const timeline = buildTimeline(buildSnapshot([e(at(22).getTime())], [], now), now)
    const tap = at(23, 50).getTime()
    const afterTap = press(timeline, onScreen(timeline, at(23, 50)), tap)
    const shown = (t: Date) => afterTap[onScreen(timeline, t)].props

    expect(widgetCount(shown(at(23, 55)))).toBe(2)
    expect(widgetCount(shown(at(0, 0, 16)))).toBe(0)
    expect(widgetCount(shown(at(0, 45, 16)))).toBe(0)
    expect(widgetLast(shown(at(0, 45, 16)))).toBe(tap)
  })

  it('keeps taps from both sides of midnight', () => {
    const before = at(23, 50).getTime()
    const after = at(0, 10, 16).getTime()
    const pending = collectPending([{ props: { pendingTs: [before] } }, { props: { pendingTs: [after] } }])
    expect(pending).toEqual([before, after])
    expect(mergePending(pending, {}).map((a) => a.dateStr)).toEqual(['2026-06-15', '2026-06-16'])
  })
})

describe('taps propagated to later entries', () => {
  it('are counted once, after the timeline moves past a 30-min boundary', () => {
    const now = at(10, 0)
    let timeline: { props: WidgetProps }[] = buildTimeline(buildSnapshot([e(at(9).getTime())], [], now), now)
    const taps = [at(10, 5), at(10, 10), at(10, 20)].map((d) => d.getTime())
    for (const ts of taps) timeline = press(timeline, 0, ts) // entry 0 is on screen until 10:30

    expect(widgetCount(timeline[0].props)).toBe(4)
    expect(widgetCount(timeline[1].props)).toBe(4) // 10:30 entry: 1 stored + 3 taps, no doubles
    expect(widgetCount(timeline[5].props)).toBe(4)

    // A fourth tap on the 10:30 entry keeps the earlier three exactly once.
    timeline = press(timeline, 1, at(10, 40).getTime())
    expect(timeline[1].props.pendingTs).toEqual([...taps, at(10, 40).getTime()])
    expect(widgetCount(timeline[2].props)).toBe(5)

    // The app merges each tap once, however many entries carry it.
    const pending = collectPending(timeline)
    expect(pending).toHaveLength(4)
    expect(mergePending(pending, {})).toHaveLength(4)
  })
})

describe('collectPending', () => {
  it('unions, dedupes and sorts across entries', () => {
    expect(collectPending([{ props: { pendingTs: [3, 1] } }, { props: { pendingTs: [2, 3] } }])).toEqual([1, 2, 3])
  })

  it('ignores missing, malformed or non-finite data', () => {
    expect(collectPending([{ props: null }, {}, { props: { pendingTs: [NaN, 5] } }, { props: { baseCount: 1 } }])).toEqual([5])
  })
})

describe('collectPendingGuesses', () => {
  it('unions guesses across entries', () => {
    expect(
      collectPendingGuesses([{ props: { pendingGuesses: { '1': 'COFFEE' } } }, { props: { pendingGuesses: { '1': 'COFFEE', '2': 'DRINKING' } } }]),
    ).toEqual({
      '1': 'COFFEE',
      '2': 'DRINKING',
    })
  })

  it('gives {} for old timelines without pendingGuesses, and drops unknown tags or bad keys', () => {
    expect(collectPendingGuesses([{ props: { pendingTs: [1] } }, { props: null }, {}])).toEqual({})
    const bad = {
      '1': 'NOPE',
      x: 'COFFEE',
      '2': 'COFFEE',
    } as unknown as Record<string, TagId>
    expect(collectPendingGuesses([{ props: { pendingGuesses: bad } }])).toEqual({ '2': 'COFFEE' })
  })
})

describe('mergePending', () => {
  it('skips taps already stored for that day (idempotent)', () => {
    const ts = at(10).getTime()
    expect(mergePending([ts], { '2026-06-15': [e(ts)] })).toEqual([])
  })

  it('merges only what is missing, leaving other entries alone', () => {
    const stored = at(9).getTime()
    const tap = at(10).getTime()
    expect(mergePending([stored, tap], { '2026-06-15': [e(stored)] })).toEqual([{ dateStr: '2026-06-15', ts: tap }])
  })

  it('dedupes repeated pending values', () => {
    const ts = at(10).getTime()
    expect(mergePending([ts, ts], {})).toHaveLength(1)
  })

  it('merging twice yields nothing the second time', () => {
    const ts = at(10).getTime()
    const first = mergePending([ts], {})
    const stored = { [first[0].dateStr]: [e(first[0].ts)] }
    expect(mergePending([ts], stored)).toEqual([])
  })

  it('works against legacy-shaped stored entries', () => {
    // parseEntries turns bare numbers into { id: String(ts), ts }
    const ts = at(10).getTime()
    expect(mergePending([ts], { '2026-06-15': [{ id: String(ts), ts }] })).toEqual([])
  })

  it('returns nothing for an empty queue', () => {
    expect(mergePending([], {})).toEqual([])
  })

  it('saves the guessed tag of a tap made while a guess showed', () => {
    const now = at(8, 0)
    let timeline: { props: WidgetProps }[] = buildTimeline(buildSnapshot([], [], now), now, () => 'COFFEE')
    const guessed = at(8, 5).getTime()
    timeline = press(timeline, 0, guessed)
    const plain = at(8, 10).getTime()
    timeline = press(
      timeline.map((t) => ({ props: { ...t.props, guess: undefined } })),
      0,
      plain,
    )
    expect(mergePending(collectPending(timeline), {}, collectPendingGuesses(timeline))).toEqual([
      { dateStr: '2026-06-15', ts: guessed, tags: ['COFFEE'] },
      { dateStr: '2026-06-15', ts: plain },
    ])
  })

  it('merges taps from an old timeline without pendingGuesses untagged', () => {
    const ts = at(10).getTime()
    const old = [
      {
        props: {
          todayCount: 1,
          lastLoggedAt: ts,
          pendingTs: [ts],
        } as unknown as WidgetProps,
      },
    ]
    expect(mergePending(collectPending(old), {}, collectPendingGuesses(old))).toEqual([{ dateStr: '2026-06-15', ts }])
  })
})

describe('carryForward', () => {
  it('keeps taps that arrived after the first read', () => {
    expect(carryForward([1, 2, 3], [1, 2])).toEqual([3])
  })

  it('returns nothing when everything was merged', () => {
    expect(carryForward([1, 2], [1, 2])).toEqual([])
  })
})

describe('stripNulls', () => {
  it('drops null fields so UserDefaults can store the props', () => {
    const item = buildTimeline(buildSnapshot([], [], at(12)), at(12))[0]
    const stripped = stripNulls(item)
    expect(stripped.props).not.toHaveProperty('lastLoggedAt')
    expect(stripped.props).not.toHaveProperty('nextAt')
    expect(stripped.props).toHaveProperty('avgGapLabel', 'N/A')
    expect(stripped.props).toMatchObject({
      baseCount: 0,
      pendingTs: [],
      interactive: true,
    })
  })

  it('keeps real values and falsy numbers', () => {
    const item = {
      date: at(12),
      props: { ...buildSnapshot([], [], at(12)), baseCount: 0, nextAt: 5 },
    }
    expect(stripNulls(item).props).toMatchObject({ baseCount: 0, nextAt: 5 })
  })

  it('leaves no null or undefined anywhere in a guessed timeline', () => {
    const now = at(8)
    const timeline = buildTimeline(buildSnapshot([], [], now), now, (d) => (d.getHours() < 9 ? 'COFFEE' : null)).map(stripNulls)
    for (const { props } of timeline) expect(Object.values(props).some((v) => v === null || v === undefined)).toBe(false)
  })
})
