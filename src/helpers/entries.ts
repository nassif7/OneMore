import { MAX_TAGS, TAGS } from '@/constants/tags'
import { TagId, TLogEntry } from '@/types'

const VALID_TAGS = new Set<TagId>(TAGS.map((t) => t.id))

const isValidTag = (x: unknown): x is TagId => typeof x === 'string' && VALID_TAGS.has(x as TagId)

/** Valid TagIds only, de-duplicated, in their original order, at most MAX_TAGS. Anything else gives []. */
export const normalizeTags = (x: unknown): TagId[] => {
  if (!Array.isArray(x)) return []
  const tags: TagId[] = []
  for (const t of x) {
    if (tags.length >= MAX_TAGS) break
    if (isValidTag(t) && !tags.includes(t)) tags.push(t)
  }
  return tags
}

const normalizeEntry = (raw: unknown): TLogEntry | null => {
  if (typeof raw === 'number') {
    return { id: String(raw), ts: raw }
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>
    if (typeof obj.id === 'string' && typeof obj.ts === 'number') {
      // `tags` wins when present; otherwise read the legacy single `tag`.
      const tags = Array.isArray(obj.tags) ? normalizeTags(obj.tags) : isValidTag(obj.tag) ? [obj.tag] : []
      return tags.length > 0 ? { id: obj.id, ts: obj.ts, tags } : { id: obj.id, ts: obj.ts }
    }
  }
  return null
}

/**
 * Parses a raw JSON string from storage into TLogEntry[].
 * Tolerates legacy `number[]`, current `TLogEntry[]`, and mixed arrays
 * (a day only partially migrated). Malformed elements are dropped;
 * malformed/absent JSON returns []. Never sorts, never writes.
 */
export const parseEntries = (json: string | null): TLogEntry[] => {
  if (!json) return []
  try {
    const parsed = JSON.parse(json)
    if (!Array.isArray(parsed)) return []
    return parsed.map(normalizeEntry).filter((e): e is TLogEntry => e !== null)
  } catch {
    console.warn('[Storage] Failed to parse JSON, returning empty array')
    return []
  }
}

export const serializeEntries = (entries: TLogEntry[]): string => JSON.stringify(entries)

/** Collision-resistant enough for a single-user local log: ms timestamp + 6 random base36 chars. */
export const generateEntryId = (): string => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
