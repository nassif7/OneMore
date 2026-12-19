import { generateEntryId, serializeEntries } from '@/helpers'
import { TagId, TLogEntry } from '@/types'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { clearAllData, getDay, keyForDate } from './storage'

// ─── Dev Demo Data Seeder ─────────────────────────────────────────────────────
// Temporary tool for generating screenshot-ready dummy data. Only ever writes
// to days that are currently empty — never touches a day with real logs — and
// records exactly which day keys it created so they can be cleanly removed
// later without affecting any real data.

const DEMO_SEEDED_DAYS_KEY = 'demo_seeded_days'

const WEIGHTED_TAGS: TagId[] = [
  'COFFEE',
  'COFFEE',
  'STRESSED',
  'STRESSED',
  'AFTER_MEAL',
  'AFTER_MEAL',
  'SOCIAL',
  'WORK_BREAK',
  'BORED',
  'DRINKING',
  'RELAXING',
  'LATE_NIGHT',
]

const randomInt = (min: number, max: number): number => Math.floor(Math.random() * (max - min + 1)) + min

// Tags follow the time of day (coffee in the morning, after-meal at lunch, drinking at night), so
// the tag guess on Home has a habit to find in screenshot data. Other hours use the general mix.
const tagPoolForHour = (hour: number): TagId[] => {
  if (hour >= 6 && hour < 10) return ['COFFEE', 'COFFEE', 'COFFEE', 'COFFEE', 'STRESSED']
  if (hour >= 12 && hour < 15) return ['AFTER_MEAL', 'AFTER_MEAL', 'AFTER_MEAL', 'AFTER_MEAL', 'SOCIAL']
  if (hour >= 20) return ['DRINKING', 'DRINKING', 'DRINKING', 'DRINKING', 'SOCIAL']
  return WEIGHTED_TAGS
}

const randomTag = (hour: number): TagId | undefined => {
  if (Math.random() > 0.55) return undefined
  const pool = tagPoolForHour(hour)
  return pool[randomInt(0, pool.length - 1)]
}

// About 1 in 5 tagged entries gets a second, different tag, so screenshots show two pills.
const SECOND_TAG_CHANCE = 0.2

const randomTags = (hour: number): TagId[] => {
  const first = randomTag(hour)
  if (!first) return []
  if (Math.random() >= SECOND_TAG_CHANCE) return [first]
  const others = WEIGHTED_TAGS.filter((t) => t !== first)
  return [first, others[randomInt(0, others.length - 1)]]
}

// Average real-world gap between cigarettes, plus variance — used to space
// entries out sequentially instead of scattering independent random
// timestamps (which clumps unrealistically in short windows).
const AVG_GAP_MINUTES = 90
const GAP_VARIANCE_MINUTES = 60
const MIN_GAP_MINUTES = 20
const MAX_ENTRIES_PER_DAY = 20

const generateDayEntries = (date: Date, now: Date): TLogEntry[] => {
  const isToday = date.toDateString() === now.toDateString()

  const dayStart = new Date(date)
  dayStart.setHours(7, 0, 0, 0)
  const dayEnd = new Date(date)
  dayEnd.setHours(23, 59, 0, 0)

  // Never generate a timestamp later than "now" — matters only for today,
  // since every other day in the seeded range is already fully in the past.
  const rangeStart = dayStart.getTime()
  const rangeEnd = isToday ? Math.min(dayEnd.getTime(), now.getTime()) : dayEnd.getTime()
  if (rangeEnd <= rangeStart) return []

  const entries: TLogEntry[] = []
  let ts = rangeStart + randomInt(0, 60) * 60000

  while (ts <= rangeEnd && entries.length < MAX_ENTRIES_PER_DAY) {
    const tags = randomTags(new Date(ts).getHours())
    entries.push(tags.length > 0 ? { id: generateEntryId(), ts, tags } : { id: generateEntryId(), ts })
    const gapMinutes = Math.max(MIN_GAP_MINUTES, AVG_GAP_MINUTES + randomInt(-GAP_VARIANCE_MINUTES, GAP_VARIANCE_MINUTES))
    ts += gapMinutes * 60000
  }

  return entries
}

export const seedDemoData = async (days: number = 30): Promise<number> => {
  if (!__DEV__) return 0 // never write demo data in a production build
  const now = new Date()
  const seededKeys: string[] = []

  for (let i = 0; i < days; i++) {
    const date = new Date(now)
    date.setDate(date.getDate() - i)

    const existing = await getDay(date)
    if (existing.length > 0) continue

    const entries = generateDayEntries(date, now)
    if (entries.length === 0) continue

    const key = keyForDate(date)
    await AsyncStorage.setItem(key, serializeEntries(entries))
    seededKeys.push(key)
  }

  const stored = await AsyncStorage.getItem(DEMO_SEEDED_DAYS_KEY)
  const allSeeded = [...(stored ? (JSON.parse(stored) as string[]) : []), ...seededKeys]
  await AsyncStorage.setItem(DEMO_SEEDED_DAYS_KEY, JSON.stringify(allSeeded))

  return seededKeys.length
}

export const clearDemoData = async (): Promise<void> => {
  if (!__DEV__) return
  const stored = await AsyncStorage.getItem(DEMO_SEEDED_DAYS_KEY)
  if (!stored) return

  const keys = JSON.parse(stored) as string[]
  if (keys.length > 0) await AsyncStorage.multiRemove(keys)
  await AsyncStorage.removeItem(DEMO_SEEDED_DAYS_KEY)
}

// ─── Legacy guess demo ────────────────────────────────────────────────────────
// Wipes all logs, then writes 28 days in the OLD pre-#23 format ({ id, ts, tag }, one `tag`, no
// `tags` key) straight to the day keys, bypassing logCigarette/addLog/setTags so nothing is
// normalised on write. Shows the tag guess working on data migrated only on read: every day has 2
// COFFEE logs within ±40 min of the current time of day and nothing else within ±70 min, so Home
// guesses COFFEE right away.

/** The stored entry shape before tags became a list. Untagged entries have no `tag` key. */
type LegacyEntry = { id: string; ts: number; tag?: TagId }

const LEGACY_DAYS = 28
const GUESS_SPREAD_MINUTES = 40
const OTHERS_CLEAR_MINUTES = 70
const MINUTES_PER_DAY = 24 * 60

const minuteOfDay = (d: Date): number => d.getHours() * 60 + d.getMinutes()

const circularMinutes = (a: number, b: number): number => {
  const diff = Math.abs(a - b) % MINUTES_PER_DAY
  return Math.min(diff, MINUTES_PER_DAY - diff)
}

const legacyId = (ts: number): string => `${ts}-${Math.random().toString(36).slice(2, 8)}`

/** A random time on `day` between `from` and `to` (minutes of day), at least OTHERS_CLEAR_MINUTES from now's time of day. */
const otherTime = (day: Date, from: number, to: number, nowMinute: number): number | null => {
  const allowed: number[] = []
  for (let m = from; m < to; m++) if (circularMinutes(m, nowMinute) > OTHERS_CLEAR_MINUTES) allowed.push(m)
  if (allowed.length === 0) return null
  const m = allowed[randomInt(0, allowed.length - 1)]
  const d = new Date(day)
  d.setHours(Math.floor(m / 60), m % 60, randomInt(0, 59), 0)
  return d.getTime()
}

const buildLegacyGuessDays = (now: Date): Record<string, LegacyEntry[]> => {
  const nowMs = now.getTime()
  const nowMinute = minuteOfDay(now)
  const entries: LegacyEntry[] = []

  for (let i = 0; i < LEGACY_DAYS; i++) {
    const isToday = i === 0

    // Same time of day as now, i days back.
    const atNow = new Date(now)
    atNow.setDate(atNow.getDate() - i)

    // 2 COFFEE within ±40 min of now's time of day. Today they must be in the past.
    for (let n = 0; n < 2; n++) {
      const offsetSeconds = randomInt(-GUESS_SPREAD_MINUTES * 60, isToday ? -60 : GUESS_SPREAD_MINUTES * 60)
      const ts = atNow.getTime() + offsetSeconds * 1000
      entries.push({ id: legacyId(ts), ts, tag: 'COFFEE' })
    }

    // 8–12 others in clusters, never within ±70 min of now's time of day.
    const total = randomInt(8, 12)
    const afterMeal = randomInt(2, 3)
    const drinking = randomInt(2, 4)
    const slots: { from: number; to: number; tag?: TagId }[] = [
      ...Array.from({ length: afterMeal }, () => ({ from: 12 * 60, to: 15 * 60, tag: 'AFTER_MEAL' as TagId })),
      ...Array.from({ length: drinking }, () => ({ from: 20 * 60, to: 24 * 60, tag: 'DRINKING' as TagId })),
      ...Array.from({ length: total - afterMeal - drinking }, () => ({ from: 7 * 60, to: 23 * 60 })),
    ]
    for (const slot of slots) {
      const ts = otherTime(atNow, slot.from, slot.to, nowMinute)
      if (ts === null || ts >= nowMs) continue // today: no future logs
      entries.push(slot.tag ? { id: legacyId(ts), ts, tag: slot.tag } : { id: legacyId(ts), ts })
    }
  }

  // Group by the calendar day each log actually falls on (a ±40 min log can cross midnight).
  const days: Record<string, LegacyEntry[]> = {}
  for (const e of entries.sort((a, b) => a.ts - b.ts)) {
    const key = keyForDate(new Date(e.ts))
    ;(days[key] ??= []).push(e)
  }
  return days
}

/** Dev only. Clears ALL data, then seeds 28 days of legacy-format logs that guarantee a COFFEE guess now. Returns the number of days written. */
export const seedLegacyGuessDemo = async (): Promise<number> => {
  if (!__DEV__) return 0 // never touch data in a production build
  const days = buildLegacyGuessDays(new Date())
  await clearAllData()
  const pairs = Object.entries(days).map(([key, entries]): [string, string] => [key, JSON.stringify(entries)])
  await AsyncStorage.multiSet(pairs)
  // Record them as demo days, so CLEAR DEMO DATA removes them too.
  await AsyncStorage.setItem(DEMO_SEEDED_DAYS_KEY, JSON.stringify(Object.keys(days)))
  return pairs.length
}
