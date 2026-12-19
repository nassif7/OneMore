import { generateEntryId, serializeEntries } from '@/helpers'
import { TagId, TLogEntry } from '@/types'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { getDay, keyForDate } from './storage'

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
