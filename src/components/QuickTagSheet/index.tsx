import TagPicker from '@/components/TagPicker'
import TagPickerFooter from '@/components/TagPickerFooter'
import useTagLimitFlash from '@/hooks/useTagLimitFlash'
import { QuickTagSheetProps, TagId } from '@/types'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Animated, Modal, PanResponder, StyleSheet, Text, TouchableOpacity, View } from 'react-native'

// ─── Quick Tag Sheet ──────────────────────────────────────────────────────────
// Tiles only change the local selection; nothing is saved per tap. In the tag view, DONE, a
// backdrop tap, swiping the handle/header down and hardware back all hand the selection to
// onDone. In the skip-nudge view they only close, so nothing is saved twice.

const CLOSE_DISTANCE = 110
const CLOSE_VELOCITY = 0.9

export default function QuickTagSheet({ visible, initialTags, guessedTag, showSkipNudge, onDone, onSkip, onDisablePrompt, onClose }: QuickTagSheetProps) {
  const [selection, setSelection] = useState<TagId[]>(initialTags)
  const [showingNudge, setShowingNudge] = useState(false)
  const [wasVisible, setWasVisible] = useState(visible)
  const [translateY] = useState(() => new Animated.Value(0))
  const { showLimit, flashLimit } = useTagLimitFlash()

  // Each time the sheet opens, start again from the entry's tags in the tag view.
  if (visible !== wasVisible) {
    setWasVisible(visible)
    if (visible) {
      setSelection(initialTags)
      setShowingNudge(false)
    }
  }

  useEffect(() => {
    if (visible) translateY.setValue(0)
  }, [visible, translateY])

  // Tag view: hand over the selection. Nudge view: SKIP already saved, so only close.
  const dismiss = useCallback(() => {
    if (showingNudge) onClose()
    else onDone(selection)
  }, [showingNudge, onClose, onDone, selection])

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 4,
        onPanResponderMove: (_, g) => translateY.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > CLOSE_DISTANCE || g.vy > CLOSE_VELOCITY) {
            Animated.timing(translateY, { toValue: 700, duration: 160, useNativeDriver: true }).start(() => dismiss())
          } else {
            Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start()
          }
        },
      }),
    [translateY, dismiss],
  )

  // SKIP goes through onSkip, which clears the entry's tags; the nudge view may follow.
  const handleSkip = () => {
    onSkip()
    if (showSkipNudge) {
      setShowingNudge(true)
    } else {
      onClose()
    }
  }

  const handleDisable = () => {
    onDisablePrompt()
    onClose()
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={dismiss}>
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={dismiss} accessibilityLabel="Close" accessibilityRole="button" />
      <Animated.View style={[styles.sheet, { transform: [{ translateY }] }]}>
        <View {...pan.panHandlers}>
          <View style={styles.handle} />
          {showingNudge ? (
            <View style={styles.header}>
              <Text style={styles.title}>SKIPPED.</Text>
            </View>
          ) : (
            <View style={styles.header}>
              <Text style={styles.title}>TAG THIS ONE?</Text>
              <TouchableOpacity onPress={handleSkip} style={styles.skipButton}>
                <Text style={styles.skipButtonText}>SKIP</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {showingNudge ? (
          <View style={styles.nudge}>
            <Text style={styles.nudgeText}>STOP ASKING AFTER EACH LOG?</Text>
            <Text style={styles.nudgeSubtext}>
              You&apos;ll still be able to tag from History. Manage this anytime in Settings.
            </Text>
            <View style={styles.nudgeButtons}>
              <TouchableOpacity onPress={dismiss} style={styles.noButton}>
                <Text style={styles.noButtonText}>NO</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleDisable} style={styles.yesButton}>
                <Text style={styles.yesButtonText}>YES, STOP ASKING</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <>
            <TagPicker value={selection} onChange={setSelection} onLimit={flashLimit} guessedTag={guessedTag} />
            <TagPickerFooter count={selection.length} showLimit={showLimit} />
            <TouchableOpacity onPress={dismiss} style={styles.doneButton} accessibilityRole="button">
              <Text style={styles.doneButtonText}>DONE</Text>
            </TouchableOpacity>
          </>
        )}
      </Animated.View>
    </Modal>
  )
}

QuickTagSheet.displayName = 'QuickTagSheet'

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheet: {
    backgroundColor: '#F5F0E8',
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderRightWidth: 3,
    borderColor: '#000',
    paddingHorizontal: 20,
    paddingBottom: 32,
    paddingTop: 12,
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: '#000',
    alignSelf: 'center',
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontFamily: 'BebasNeue',
    fontSize: 28,
    letterSpacing: 2,
    color: '#000',
  },
  skipButton: {
    borderWidth: 3,
    borderColor: '#000',
    backgroundColor: '#000',
    paddingHorizontal: 16,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 4,
  },
  skipButtonText: {
    fontFamily: 'BebasNeue',
    fontSize: 18,
    letterSpacing: 2,
    color: '#C0392B',
  },
  doneButton: {
    marginTop: 16,
    marginRight: 4,
    borderWidth: 3,
    borderColor: '#000',
    backgroundColor: '#000',
    paddingVertical: 12,
    alignItems: 'center',
    shadowColor: '#C0392B',
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 4,
  },
  doneButtonText: {
    fontFamily: 'BebasNeue',
    fontSize: 22,
    letterSpacing: 3,
    color: '#fff',
  },
  nudge: {
    borderWidth: 2,
    borderColor: '#000',
    padding: 16,
    gap: 8,
  },
  nudgeText: {
    fontFamily: 'BebasNeue',
    fontSize: 18,
    letterSpacing: 1,
    color: '#000',
  },
  nudgeSubtext: {
    fontFamily: 'SpaceMono',
    fontSize: 10,
    letterSpacing: 0.5,
    color: '#666',
    lineHeight: 16,
  },
  nudgeButtons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  noButton: {
    flex: 1,
    borderWidth: 2,
    borderColor: '#000',
    backgroundColor: '#fff',
    paddingVertical: 10,
    alignItems: 'center',
  },
  noButtonText: {
    fontFamily: 'BebasNeue',
    fontSize: 15,
    letterSpacing: 1,
    color: '#000',
  },
  yesButton: {
    flex: 1,
    borderWidth: 2,
    borderColor: '#000',
    backgroundColor: '#000',
    paddingVertical: 10,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 3,
  },
  yesButtonText: {
    fontFamily: 'BebasNeue',
    fontSize: 15,
    letterSpacing: 1,
    color: '#fff',
  },
})
