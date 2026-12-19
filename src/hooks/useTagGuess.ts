import { guessTag } from '@/helpers/tagGuess'
import { getLastMonth } from '@/services/storage'
import { TagId, TLogEntry } from '@/types'
import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'

const REFRESH_MS = 5 * 60 * 1000

/**
 * The tag guess for a cigarette logged right now (see guessTag), from the last month of logs plus
 * today's entries as the screen has them. Read-only: nothing is stored. Recomputes when the screen gains focus, when `todayEntries`
 * changes (after a log or a widget sync), and every 5 minutes while focused. When `enabled` is
 * false it does no work and returns null. Errors are logged and give null.
 */
export default function useTagGuess(enabled: boolean, todayEntries: TLogEntry[]): TagId | null {
  const [guess, setGuess] = useState<TagId | null>(null)

  useFocusEffect(
    useCallback(() => {
      if (!enabled) return
      let cancelled = false

      const run = async () => {
        try {
          const days = await getLastMonth()
          // Today's in-memory entries are the freshest copy; de-duplicate by id so none counts twice.
          const byId = new Map<string, TLogEntry>()
          for (const e of [...Object.values(days).flat(), ...todayEntries]) byId.set(e.id, e)
          const result = guessTag([...byId.values()], new Date())
          if (!cancelled) setGuess(result)
        } catch (error) {
          console.error('[useTagGuess] Failed to compute the tag guess:', error)
          if (!cancelled) setGuess(null)
        }
      }

      run()
      const timer = setInterval(run, REFRESH_MS)
      return () => {
        cancelled = true
        clearInterval(timer)
      }
    }, [enabled, todayEntries]),
  )

  return enabled ? guess : null
}
