import { TagId, TLogEntry } from '@/types'
import { normalizeTags } from './entries'
import { formatAvgGap, NO_GAP_LABEL } from './gap'
import { toCalendarDateString } from './time'

// ─── Types ────────────────────────────────────────────────────────────────────

/**
 * Props every widget timeline entry carries. `pendingTs` is the +1 queue written by the widget.
 * The widget shows count = baseCount + pendingTs with ts >= dayStart, and last =
 * max(lastLoggedAt, ...pendingTs) (see widgetCount / widgetLast). A press merges its new
 * `pendingTs` / `pendingGuesses` into the entry on screen and every later entry (patched
 * expo-widgets, see patches/), so the taps survive the timeline moving on.
 */
export type WidgetProps = {
  /** Stored logs for this entry's day (pending taps not included). */
  baseCount: number
  /** Local midnight of this entry's day (ms). Pending taps before it belong to an earlier day. */
  dayStart: number
  /** Latest stored log of this entry's day (or carried over from the day before), or null. */
  lastLoggedAt: number | null
  pendingTs: number[]
  /** The tag guessed for a pending tap, keyed by String(ts). Only taps made while a guess showed. */
  pendingGuesses?: Record<string, TagId>
  /** The tag guessed for this entry's time of day. The +1 button shows it and the tap is saved with it. */
  guess?: TagId
  /** False on iOS 16, where widget buttons are unavailable; the widget hides +1. */
  interactive: boolean
  /** Today's average gap, formatted exactly like the home screen ("36m"), or "N/A" with fewer than 2 entries. */
  avgGapLabel: string
  /** When the next nudge is due (ms). The widget counts down to it with a system timer. */
  nextAt: number | null
  /** Rotating home-screen copy ("GO ON THEN."). Picked at sync time. */
  line: string
}

export type SnapshotExtras = {
  interactive?: boolean
  nextAt?: number | null
  line?: string
  /** Guesses of the pending taps, as read from the timeline (collectPendingGuesses). */
  pendingGuesses?: Record<string, TagId>
}

export type WidgetTimelineItem = { date: Date; props: WidgetProps }

export type PendingAdd = { dateStr: string; ts: number; tags?: TagId[] }

/** The guessed tag at a given time, or null for no guess. */
export type GuessAt = (date: Date) => TagId | null

// ─── Day helpers ──────────────────────────────────────────────────────────────

export const startOfNextDay = (now: Date): Date => new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0)

export const startOfDay = (date: Date): Date => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0)

const isSameLocalDay = (ts: number, now: Date): boolean => toCalendarDateString(new Date(ts)) === toCalendarDateString(now)

// ─── Snapshot / timeline ──────────────────────────────────────────────────────

/**
 * Builds the props for "now" from today's stored entries plus any not-yet-merged taps.
 * Pending taps made today still count (the widget adds them to baseCount), so the widget never
 * shows less than the user tapped. A pending tap that is already stored is dropped from the queue,
 * so it is never counted twice.
 */
export const buildSnapshot = (todayEntries: TLogEntry[], pendingTs: number[], now: Date, extras: SnapshotExtras = {}): WidgetProps => {
  const storedTs = todayEntries.map((e) => e.ts)
  const stored = new Set(storedTs)
  const queue = pendingTs.filter((ts) => !stored.has(ts))
  const todayTs = Array.from(new Set([...storedTs, ...queue.filter((ts) => isSameLocalDay(ts, now))]))
  const guesses = Object.fromEntries(Object.entries(extras.pendingGuesses ?? {}).filter(([ts]) => queue.includes(Number(ts))))
  return {
    baseCount: todayEntries.length,
    dayStart: startOfDay(now).getTime(),
    lastLoggedAt: storedTs.length > 0 ? Math.max(...storedTs) : null,
    pendingTs: queue,
    ...(Object.keys(guesses).length > 0 ? { pendingGuesses: guesses } : {}),
    interactive: extras.interactive ?? true,
    avgGapLabel: formatAvgGap(todayTs),
    nextAt: extras.nextAt ?? null,
    line: extras.line ?? '',
  }
}

/** The count the widget shows for an entry. The widget body computes the same inline (it can't import). */
export const widgetCount = (props: Pick<WidgetProps, 'baseCount' | 'dayStart' | 'pendingTs'>): number =>
  props.baseCount + props.pendingTs.filter((ts) => ts >= props.dayStart).length

/** The "last one" time the widget shows for an entry, or null. Same inline copy in the widget body. */
export const widgetLast = (props: Pick<WidgetProps, 'lastLoggedAt' | 'pendingTs'>): number | null => {
  const all = [...(props.lastLoggedAt != null ? [props.lastLoggedAt] : []), ...props.pendingTs]
  return all.length > 0 ? Math.max(...all) : null
}

const TIMELINE_STEP_MS = 30 * 60 * 1000
const TIMELINE_SPAN_MS = 12 * 60 * 60 * 1000

/** "now", then every :00 and :30 on the clock up to 12 hours after now: 25 entries. Midnight is always an entry. */
export const timelineDates = (now: Date): Date[] => {
  const first = new Date(now)
  first.setSeconds(0, 0)
  first.setMinutes(now.getMinutes() < 30 ? 30 : 60)
  const dates = [now]
  for (let t = first.getTime(); t <= now.getTime() + TIMELINE_SPAN_MS; t += TIMELINE_STEP_MS) dates.push(new Date(t))
  return dates
}

/**
 * Entries for the next 12 hours: "now", then every half hour on the clock (see timelineDates), so the
 * guess follows the time of day. If midnight is further away than that, a midnight entry is added
 * at the end, so the count still resets on time when the app is not opened again that day. Entries
 * on the next day get baseCount 0, that day's dayStart and no average gap. `lastLoggedAt` and the
 * pending queue are carried on every entry, so "time since last" keeps counting and no tap is lost.
 * Each entry's guess is `guessAt(entry date)`; the last entry has none (nor the added midnight
 * entry), because WidgetKit keeps showing the last entry after the timeline runs out, when the
 * guess would be stale.
 */
export const buildTimeline = (snapshot: WidgetProps, now: Date, guessAt?: GuessAt): WidgetTimelineItem[] => {
  const windowDates = timelineDates(now)
  const nextDayStart = startOfNextDay(now).getTime()
  const dates = nextDayStart > windowDates[windowDates.length - 1].getTime() ? [...windowDates, new Date(nextDayStart)] : windowDates
  return dates.map((date, i) => {
    const guess = guessAt && i < windowDates.length - 1 ? (guessAt(date) ?? undefined) : undefined
    const props: WidgetProps =
      date.getTime() < nextDayStart
        ? { ...snapshot }
        : {
            ...snapshot,
            baseCount: 0,
            dayStart: startOfDay(date).getTime(),
            avgGapLabel: NO_GAP_LABEL,
            // A nudge time that has already passed by midnight is stale.
            nextAt: snapshot.nextAt !== null && snapshot.nextAt > nextDayStart ? snapshot.nextAt : null,
          }
    delete props.guess
    return { date, props: guess ? { ...props, guess } : props }
  })
}

// ─── Pending queue ────────────────────────────────────────────────────────────

/** Union of `pendingTs` across every timeline entry (past and future), de-duplicated and ascending. */
export const collectPending = (entries: { props?: Partial<WidgetProps> | null }[]): number[] => {
  const all = entries.flatMap((e) => (Array.isArray(e.props?.pendingTs) ? e.props.pendingTs : []))
  return Array.from(new Set(all.filter((ts) => Number.isFinite(ts)))).sort((a, b) => a - b)
}

/**
 * Union of `pendingGuesses` across every timeline entry, like collectPending. Keys that are not a
 * finite timestamp and values that are not a known tag are dropped; old timelines without the
 * field give {}.
 */
export const collectPendingGuesses = (entries: { props?: Partial<WidgetProps> | null }[]): Record<string, TagId> => {
  const out: Record<string, TagId> = {}
  for (const e of entries) {
    const guesses = e.props?.pendingGuesses
    if (!guesses || typeof guesses !== 'object') continue
    for (const [ts, tag] of Object.entries(guesses)) {
      const [valid] = normalizeTags([tag])
      if (valid && Number.isFinite(Number(ts))) out[String(Number(ts))] = valid
    }
  }
  return out
}

/**
 * Which pending taps still need adding to storage. Each tap goes to the day of its own
 * timestamp, and is skipped if that day already has an entry with the same `ts`; this makes
 * the merge idempotent, so the foreground sync and the interaction listener can both run it.
 * A tap made while the widget showed a guess is added with that tag.
 */
export const mergePending = (
  pendingTs: number[],
  existingByDate: Record<string, TLogEntry[]>,
  pendingGuesses: Record<string, TagId> = {},
): PendingAdd[] => {
  const seen = new Set<string>()
  const adds: PendingAdd[] = []
  for (const ts of [...pendingTs].sort((a, b) => a - b)) {
    const dateStr = toCalendarDateString(new Date(ts))
    const dedupeKey = `${dateStr}|${ts}`
    if (seen.has(dedupeKey)) continue
    seen.add(dedupeKey)
    if ((existingByDate[dateStr] ?? []).some((e) => e.ts === ts)) continue
    const tags = pendingGuesses[String(ts)] ? normalizeTags([pendingGuesses[String(ts)]]) : []
    adds.push(tags.length > 0 ? { dateStr, ts, tags } : { dateStr, ts })
  }
  return adds
}

/**
 * Re-read-before-write: taps in `latest` that were not part of the batch we merged. They arrived
 * between our first read and our write, so they must stay queued instead of being wiped.
 *
 * Known, accepted race: a tap landing between this second read and the timeline write that
 * follows is still lost, because widget and app share no lock and the write cannot be made
 * atomic from JS. The window is a few milliseconds and the cost is one missed +1, so it is accepted.
 */
export const carryForward = (latestPending: number[], mergedPending: number[]): number[] => {
  const merged = new Set(mergedPending)
  return latestPending.filter((ts) => !merged.has(ts))
}

/**
 * The native side persists timeline props in UserDefaults, which cannot store null, so null fields
 * are dropped before writing. The widget reads a missing field as "no value".
 */
export const stripNulls = (item: WidgetTimelineItem): WidgetTimelineItem => ({
  date: item.date,
  props: Object.fromEntries(Object.entries(item.props).filter(([, v]) => v !== null && v !== undefined)) as unknown as WidgetProps,
})
