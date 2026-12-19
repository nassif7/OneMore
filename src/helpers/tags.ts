import { MAX_TAGS } from '@/constants/tags'
import { TagId } from '@/types'

export type ToggleTagResult = { tags: TagId[]; hitLimit: boolean }

/**
 * One tap on a tag tile. A picked tag is removed; a new tag is added at the end. When `max` tags
 * are already picked, a new tag is ignored and `hitLimit` is true.
 */
export const toggleTag = (selected: TagId[], id: TagId, max: number = MAX_TAGS): ToggleTagResult => {
  if (selected.includes(id)) return { tags: selected.filter((t) => t !== id), hitLimit: false }
  if (selected.length >= max) return { tags: selected, hitLimit: true }
  return { tags: [...selected, id], hitLimit: false }
}

/** True when both lists hold the same tags in the same order. */
export const sameTags = (a: TagId[], b: TagId[]): boolean => a.length === b.length && a.every((t, i) => t === b[i])
