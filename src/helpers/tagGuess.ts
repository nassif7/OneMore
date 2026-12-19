import { TAGS } from '@/constants/tags'
import { TagId, TLogEntry } from '@/types'

const WINDOW_DAYS = 28
const WINDOW_MINUTES = 60
const MIN_TAGGED = 5
const DAY_MS = 24 * 60 * 60 * 1000
const MINUTES_PER_DAY = 24 * 60

/** Local time of day in minutes (seconds included), 0 to <1440. */
const minuteOfDay = (d: Date): number => d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60 + d.getMilliseconds() / 60000

/** Distance between two times of day on a 24-hour circle: 23:30 and 00:20 are 50 minutes apart. */
const circularMinutes = (a: number, b: number): number => {
  const d = Math.abs(a - b)
  return Math.min(d, MINUTES_PER_DAY - d)
}

/**
 * Guesses the tag for a cigarette logged at `now` from the user's own recent habits.
 *
 * Looks at entries from the last 28 days (strictly before `now`) whose local time of day is within
 * ±60 minutes of now's. Untagged entries are ignored, and a 2-tag entry counts once for each tag.
 * Returns the top tag only when there are at least 5 tagged entries and it is on more than half
 * of them; otherwise null. A tie for the top goes to the tag listed first in TAGS.
 */
export const guessTag = (entries: TLogEntry[], now: Date): TagId | null => {
  const nowMs = now.getTime()
  const nowMinute = minuteOfDay(now)
  const counts = new Map<TagId, number>()
  let tagged = 0

  for (const e of entries) {
    if (!e.tags || e.tags.length === 0) continue
    if (e.ts >= nowMs || e.ts < nowMs - WINDOW_DAYS * DAY_MS) continue
    if (circularMinutes(minuteOfDay(new Date(e.ts)), nowMinute) > WINDOW_MINUTES) continue
    tagged += 1
    for (const tag of e.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  }

  if (tagged < MIN_TAGGED) return null

  let top: TagId | null = null
  let topCount = 0
  for (const { id } of TAGS) {
    const count = counts.get(id) ?? 0
    if (count > topCount) {
      top = id
      topCount = count
    }
  }
  return top !== null && topCount * 2 > tagged ? top : null
}
