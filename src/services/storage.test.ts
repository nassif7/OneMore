import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Notifications from 'expo-notifications'
import { addLog, clearAllData, deleteLog, editLog, getDay, keyForDate, logCigarette, setTags } from './storage'

jest.mock('expo-notifications', () => ({
  cancelAllScheduledNotificationsAsync: jest.fn(),
}))

const TEST_DATE = new Date('2024-01-15T12:00:00')

beforeEach(async () => {
  await AsyncStorage.clear()
  jest.clearAllMocks()
})

describe('logCigarette', () => {
  it('appends an entry with a generated id and current timestamp', async () => {
    const before = Date.now()
    const entries = await logCigarette()
    expect(entries).toHaveLength(1)
    expect(typeof entries[0].id).toBe('string')
    expect(entries[0].ts).toBeGreaterThanOrEqual(before)
  })

  it('generates distinct ids across sequential calls', async () => {
    const first = await logCigarette()
    const second = await logCigarette()
    expect(second).toHaveLength(2)
    expect(second[0].id).not.toBe(second[1].id)
    expect(first[0].id).toBe(second[0].id)
  })
})

describe('backward compatibility with legacy data', () => {
  it('getDay returns derived ids for a legacy number[] day and leaves the raw stored value unchanged', async () => {
    const key = keyForDate(TEST_DATE)
    const legacyRaw = JSON.stringify([1000, 2000])
    await AsyncStorage.setItem(key, legacyRaw)

    const entries = await getDay(TEST_DATE)
    expect(entries).toEqual([
      { id: '1000', ts: 1000 },
      { id: '2000', ts: 2000 },
    ])

    const rawAfterRead = await AsyncStorage.getItem(key)
    expect(rawAfterRead).toBe(legacyRaw)
  })

  it('rewrites the whole day to object shape once any entry in it is mutated', async () => {
    const key = keyForDate(TEST_DATE)
    await AsyncStorage.setItem(key, JSON.stringify([1000, 2000]))

    await addLog(TEST_DATE, 3000)

    const rawAfterWrite = await AsyncStorage.getItem(key)
    const parsed = JSON.parse(rawAfterWrite as string)
    expect(parsed).toHaveLength(3)
    for (const entry of parsed) {
      expect(typeof entry).toBe('object')
      expect(typeof entry.id).toBe('string')
      expect(typeof entry.ts).toBe('number')
    }
  })

  it('deleteLog can remove a legacy entry by its derived id', async () => {
    const key = keyForDate(TEST_DATE)
    await AsyncStorage.setItem(key, JSON.stringify([1000, 2000]))

    const updated = await deleteLog(TEST_DATE, '1000')
    expect(updated).toEqual([{ id: '2000', ts: 2000 }])
  })
})

describe('addLog', () => {
  it('creates a fresh generated id (not derived from timestamp) and inserts in sorted position', async () => {
    await addLog(TEST_DATE, 3000)
    const updated = await addLog(TEST_DATE, 1000, ['COFFEE'])

    expect(updated.map((e) => e.ts)).toEqual([1000, 3000])
    expect(updated[0].id).not.toBe('1000')
    expect(updated[0].tags).toEqual(['COFFEE'])
  })

  it('normalizes tags and writes no key for an empty or all-invalid list', async () => {
    await addLog(TEST_DATE, 1000, ['COFFEE', 'COFFEE', 'NOPE' as never, 'BORED', 'SOCIAL'])
    await addLog(TEST_DATE, 2000, [])
    await addLog(TEST_DATE, 3000, ['NOPE' as never])

    const raw = JSON.parse((await AsyncStorage.getItem(keyForDate(TEST_DATE))) as string)
    expect(raw[0].tags).toEqual(['COFFEE', 'BORED'])
    expect('tags' in raw[1]).toBe(false)
    expect('tags' in raw[2]).toBe(false)
  })
})

describe('editLog', () => {
  it('matches by id, updates only that entry, leaves others and their tags untouched', async () => {
    const afterFirst = await addLog(TEST_DATE, 1000, ['BORED'])
    const afterSecond = await addLog(TEST_DATE, 2000)
    const targetId = afterSecond.find((e) => e.ts === 2000)!.id
    const otherId = afterFirst[0].id

    const updated = await editLog(TEST_DATE, targetId, 5000)

    const edited = updated.find((e) => e.id === targetId)!
    const other = updated.find((e) => e.id === otherId)!
    expect(edited.ts).toBe(5000)
    expect(other.ts).toBe(1000)
    expect(other.tags).toEqual(['BORED'])
  })
})

describe('editLog with two tags', () => {
  it("changing a 2-tag entry's time keeps both tags, in order", async () => {
    const created = await addLog(TEST_DATE, 1000, ['COFFEE', 'STRESSED'])
    const updated = await editLog(TEST_DATE, created[0].id, 4000)
    expect(updated[0]).toEqual({ id: created[0].id, ts: 4000, tags: ['COFFEE', 'STRESSED'] })

    const raw = JSON.parse((await AsyncStorage.getItem(keyForDate(TEST_DATE))) as string)
    expect(raw[0].tags).toEqual(['COFFEE', 'STRESSED'])
  })
})

describe('deleteLog', () => {
  it('removes only the entry matching the given id', async () => {
    const afterFirst = await addLog(TEST_DATE, 1000)
    const afterSecond = await addLog(TEST_DATE, 2000)
    const idToDelete = afterFirst[0].id
    expect(afterSecond).toHaveLength(2)

    const updated = await deleteLog(TEST_DATE, idToDelete)
    expect(updated).toHaveLength(1)
    expect(updated[0].ts).toBe(2000)
  })
})

describe('setTags', () => {
  it('sets tags on an untagged entry', async () => {
    const created = await addLog(TEST_DATE, 1000)
    const updated = await setTags(TEST_DATE, created[0].id, ['STRESSED'])
    expect(updated[0].tags).toEqual(['STRESSED'])
  })

  it('replaces existing tags, normalizing the new list', async () => {
    const created = await addLog(TEST_DATE, 1000, ['STRESSED'])
    const updated = await setTags(TEST_DATE, created[0].id, ['COFFEE', 'COFFEE', 'BORED', 'SOCIAL'])
    expect(updated[0].tags).toEqual(['COFFEE', 'BORED'])
  })

  it('clears tags with an empty list, removing the key from storage', async () => {
    const created = await addLog(TEST_DATE, 1000, ['STRESSED', 'BORED'])
    const updated = await setTags(TEST_DATE, created[0].id, [])
    expect('tags' in updated[0]).toBe(false)

    const raw = JSON.parse((await AsyncStorage.getItem(keyForDate(TEST_DATE))) as string)
    expect('tags' in raw[0]).toBe(false)
  })

  it('leaves other entries untouched', async () => {
    await addLog(TEST_DATE, 1000, ['BORED'])
    const created = await addLog(TEST_DATE, 2000)
    const updated = await setTags(TEST_DATE, created[1].id, ['COFFEE'])
    expect(updated[0].tags).toEqual(['BORED'])
    expect(updated[1].tags).toEqual(['COFFEE'])
  })

  it('is a no-op for an unknown id', async () => {
    const created = await addLog(TEST_DATE, 1000)
    const updated = await setTags(TEST_DATE, 'nonexistent-id', ['BORED'])
    expect(updated).toEqual(created)
  })
})

describe('migrating stored days from tag to tags', () => {
  it('rewriting a day with old entries saves them as tags and loses nothing', async () => {
    const key = keyForDate(TEST_DATE)
    await AsyncStorage.setItem(
      key,
      JSON.stringify([500, { id: 'old', ts: 1000, tag: 'BORED' }, { id: 'plain', ts: 1500 }, { id: 'new', ts: 2000, tags: ['COFFEE', 'SOCIAL'] }]),
    )

    await addLog(TEST_DATE, 3000)

    const raw = JSON.parse((await AsyncStorage.getItem(key)) as string)
    expect(raw).toHaveLength(5)
    expect(raw.slice(0, 4)).toEqual([
      { id: '500', ts: 500 },
      { id: 'old', ts: 1000, tags: ['BORED'] },
      { id: 'plain', ts: 1500 },
      { id: 'new', ts: 2000, tags: ['COFFEE', 'SOCIAL'] },
    ])
    expect(raw.some((e: Record<string, unknown>) => 'tag' in e)).toBe(false)
  })

  it('logCigarette keeps the old tags of earlier entries that day', async () => {
    const key = keyForDate(new Date())
    await AsyncStorage.setItem(key, JSON.stringify([{ id: 'old', ts: 1000, tag: 'STRESSED' }]))

    const entries = await logCigarette()

    expect(entries[0]).toEqual({ id: 'old', ts: 1000, tags: ['STRESSED'] })
    expect('tags' in entries[1]).toBe(false)
  })

  it('logCigarette can store tags on the new entry', async () => {
    const entries = await logCigarette(['COFFEE'])
    expect(entries[0].tags).toEqual(['COFFEE'])
  })
})

describe('clearAllData', () => {
  it('removes all day keys and notification keys, and cancels scheduled notifications', async () => {
    await addLog(TEST_DATE, 1000)
    await AsyncStorage.setItem('next_notification_time', '123')

    await clearAllData()

    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled()
    const remainingKeys = await AsyncStorage.getAllKeys()
    expect(remainingKeys).toEqual([])
  })
})
