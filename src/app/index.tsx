import { BottomNav, QuickTagSheet, ScreenHeader } from '@/components'
import CounterBlock from '@/components/CounterBlock'
import NudgeBox from '@/components/NudgeBox'
import SmokeButton from '@/components/SmokeButton'
import { sameTags } from '@/helpers/tags'
import useQuickTagPromptEnabled from '@/hooks/useQuickTagPromptEnabled'
import useSmokeLogger from '@/hooks/useSmokeLogger'
import useTagGuess from '@/hooks/useTagGuess'
import useTagsEnabled from '@/hooks/useTagsEnabled'
import useTodayTimes from '@/hooks/useTodayTimes'
import { getNextNotificationTime } from '@/services/notifications'
import { getSkipNudgeShown, setSkipNudgeShown } from '@/services/settings'
import { getAvgGap, getTimeSinceLast } from '@/services/stats'
import { setTags } from '@/services/storage'
import { TagId, TLogEntry } from '@/types'
import { router } from 'expo-router'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'

export default function HomeScreen() {
    const [nextNotificationTime, setNextNotificationTime] = useState<number | null>(null)
  const [quickTagEntry, setQuickTagEntry] = useState<TLogEntry | null>(null)
  const [skipNudgeShown, setSkipNudgeShownState] = useState<boolean>(true)
  const { entries, setEntries } = useTodayTimes()
  const { enabled: tagsEnabled } = useTagsEnabled()
  const { enabled: quickPromptEnabled, setEnabled: setQuickPromptEnabled } = useQuickTagPromptEnabled()
  // The tag guess only runs with tags on and ASK AFTER LOGGING on.
  const guessEnabled = tagsEnabled && quickPromptEnabled
  const guess = useTagGuess(guessEnabled, entries)
  const [loggedGuess, setLoggedGuess] = useState<TagId | null>(null)

  const loadNudgeData = useCallback(async () => {
    try {
      const time = await getNextNotificationTime()
      setNextNotificationTime(time)
    } catch (error) {
      console.error('[HomeScreen] Failed to load nudge data:', error)
    }
  }, [])

  useEffect(() => {
    loadNudgeData()
  }, [entries, loadNudgeData])

  useEffect(() => {
    getSkipNudgeShown()
      .then(setSkipNudgeShownState)
      .catch((error) => console.error('[HomeScreen] Failed to load skip nudge state:', error))
  }, [])

  const { nudge, handleSmoke } = useSmokeLogger({
    onSmoked: (updated) => {
      setEntries(updated)
      if (tagsEnabled && quickPromptEnabled) setQuickTagEntry(updated[updated.length - 1])
    },
    onScheduled: loadNudgeData,
  })

  // Logs with exactly the guess the button shows at this moment, and never with a guess when guessing is off.
  const handleSmokePress = () => {
    const tagGuess = guessEnabled ? guess : null
    setLoggedGuess(tagGuess)
    return handleSmoke(tagGuess ? [tagGuess] : undefined)
  }

  // Writes only when the selection differs from the entry's stored tags (order counts).
  const saveQuickTags = async (entry: TLogEntry, tags: TagId[]) => {
    if (sameTags(tags, entry.tags ?? [])) return
    try {
      await setTags(new Date(entry.ts), entry.id, tags)
    } catch (error) {
      console.error('[HomeScreen] Failed to set tags:', error)
    }
  }

  const handleQuickTagDone = async (tags: TagId[]) => {
    if (quickTagEntry) await saveQuickTags(quickTagEntry, tags)
    setQuickTagEntry(null)
  }

  // SKIP saves an empty selection the same way DONE would, without closing, so the skip nudge can show.
  const handleSkip = () => {
    if (quickTagEntry) saveQuickTags(quickTagEntry, [])
    if (!skipNudgeShown) {
      setSkipNudgeShownState(true)
      setSkipNudgeShown().catch((error) => console.error('[HomeScreen] Failed to save skip nudge state:', error))
    }
  }

  const count = entries.length
  const avgGap = useMemo(() => getAvgGap(entries), [entries])
  const timeSinceLast = useMemo(() => getTimeSinceLast(entries), [entries])

  return (
    <View style={styles.container}>
      <ScreenHeader showDate onAbout={() => router.push('/about')} />
      <CounterBlock count={count} avgGap={avgGap} timeSinceLast={timeSinceLast} />
      <NudgeBox nextNotificationTime={nextNotificationTime} nudge={nudge} />
      <SmokeButton guess={guess} onPress={handleSmokePress} />
      <QuickTagSheet
        visible={quickTagEntry !== null}
        initialTags={quickTagEntry?.tags ?? []}
        guessedTag={loggedGuess ?? undefined}
        showSkipNudge={!skipNudgeShown}
        onDone={handleQuickTagDone}
        onSkip={handleSkip}
        onDisablePrompt={() => setQuickPromptEnabled(false)}
        onClose={() => setQuickTagEntry(null)}
      />
      <BottomNav />
    </View>
  )
}

HomeScreen.displayName = 'HomeScreen'

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F0E8',
  },
})
