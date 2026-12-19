import { NUDGES } from '@/constants'
import { toCalendarDateString } from '@/helpers'
import { guessTag } from '@/helpers/tagGuess'
import {
  buildSnapshot,
  buildTimeline,
  carryForward,
  collectPending,
  collectPendingGuesses,
  GuessAt,
  mergePending,
  stripNulls,
} from '@/helpers/widgetSync'
import { getNextNotificationTime } from '@/services/notifications'
import { getQuickTagPromptEnabled, getTagsEnabled } from '@/services/settings'
import { addLog, getDay, getLastMonth } from '@/services/storage'
import { TLogEntry } from '@/types'
import OneMoreWidget from '@/widgets/OneMoreWidget'
import { addUserInteractionListener } from 'expo-widgets'
import { AppState, Platform } from 'react-native'

// Widget buttons need iOS 17; on iOS 16 the widget hides +1 and only shows count and time.
const isInteractive = (): boolean => Platform.OS === 'ios' && parseInt(String(Platform.Version), 10) >= 17

const mergedListeners = new Set<() => void>()

/** Notifies screens that taps from the widget were merged into storage, so they can reload. */
export const onWidgetMerged = (listener: () => void): (() => void) => {
  mergedListeners.add(listener)
  return () => mergedListeners.delete(listener)
}

/**
 * The widget's guess at a given time, or undefined when guessing is off. Same rule as Home: only
 * when MOOD TAGS and ASK AFTER LOGGING are both on. Reads the last month once per sync.
 */
const loadGuessAt = async (): Promise<GuessAt | undefined> => {
  try {
    const [tagsOn, askOn] = await Promise.all([getTagsEnabled(), getQuickTagPromptEnabled()])
    if (!tagsOn || !askOn) return undefined
    const entries = Object.values(await getLastMonth()).flat()
    return (date) => guessTag(entries, date)
  } catch (error) {
    console.error('[Widget] Failed to load the tag guess:', error)
    return undefined
  }
}

const doSync = async (): Promise<void> => {
  if (Platform.OS !== 'ios') return
  const now = new Date()

  // 1. Merge pending +1 taps into the main store. They are read from every timeline entry
  //    (see collectPending), then filed under the day of their own timestamp, with the tag the
  //    widget guessed when it was tapped, if any.
  const firstRead = await OneMoreWidget.getTimeline()
  const pending = collectPending(firstRead)
  const guesses = collectPendingGuesses(firstRead)
  let merged = 0
  if (pending.length > 0) {
    const existingByDate: Record<string, TLogEntry[]> = {}
    for (const ts of pending) {
      const dateStr = toCalendarDateString(new Date(ts))
      if (!(dateStr in existingByDate)) existingByDate[dateStr] = await getDay(new Date(ts))
    }
    for (const { ts, tags } of mergePending(pending, existingByDate, guesses)) {
      await addLog(new Date(ts), ts, tags)
      merged += 1
    }
  }

  // 2. Rebuild the snapshot from storage. Re-read the timeline right before writing and keep any
  //    tap that arrived after step 1 queued (carryForward); see its comment for the accepted race.
  const today = await getDay(now)
  const nextAt = await getNextNotificationTime().catch(() => null)
  const line = NUDGES[Math.floor(Math.random() * NUDGES.length)]
  const interactive = isInteractive()
  const guessAt = interactive ? await loadGuessAt() : undefined // no buttons on iOS 16, so no guess
  const latest = await OneMoreWidget.getTimeline()
  const stillPending = carryForward(collectPending(latest), pending)
  const snapshot = buildSnapshot(today, stillPending, now, { interactive, nextAt, line, pendingGuesses: collectPendingGuesses(latest) })
  OneMoreWidget.updateTimeline(buildTimeline(snapshot, now, guessAt).map(stripNulls))

  if (merged > 0) mergedListeners.forEach((l) => l())
}

let chain: Promise<void> = Promise.resolve()

/**
 * Pushes the current state to the widget and merges its pending taps. Calls are serialised and the
 * merge is idempotent, so the foreground sync and the interaction listener can safely overlap.
 * Never rejects: a widget failure must not break logging.
 */
export const syncWidget = (): Promise<void> => {
  chain = chain.then(doSync).catch((error) => console.error('[Widget] Sync failed:', error))
  return chain
}

/** Syncs on launch, on every foreground, and whenever a widget button is pressed while the app is alive. */
export const startWidgetSync = (): (() => void) => {
  if (Platform.OS !== 'ios') return () => {}
  syncWidget()
  const appState = AppState.addEventListener('change', (s) => {
    if (s === 'active') syncWidget()
  })
  const interaction = addUserInteractionListener(() => {
    syncWidget()
  })
  return () => {
    appState.remove()
    interaction.remove()
  }
}
