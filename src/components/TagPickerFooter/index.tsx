import { MAX_TAGS } from '@/constants/tags'
import { TagPickerFooterProps } from '@/types'
import React from 'react'
import { StyleSheet, Text, View } from 'react-native'

// ─── Tag Picker Footer ────────────────────────────────────────────────────────
// Sits under the TagPicker grid in both tag sheets: "N OF 2" on the left, a hint on the right,
// and a red "MAX 2" box next to the count while a tap past the limit is being ignored.

// The 1-tag hint names how that sheet is finished: swiping down on Home, SAVE in History.
const HINTS = {
  quick: ['PICK UP TO TWO.', 'TAP ONE MORE, OR SWIPE DOWN.', "THAT'S THE LOT."],
  edit: ['PICK UP TO TWO.', 'PICK ONE MORE, OR SAVE.', "THAT'S THE LOT."],
}

export default function TagPickerFooter({ count, showLimit, context = 'quick' }: TagPickerFooterProps) {
  const hints = HINTS[context]
  return (
    <View style={styles.footer}>
      <View style={styles.countRow}>
        <Text style={styles.count}>{`${count} OF ${MAX_TAGS}`}</Text>
        {showLimit && (
          <View style={styles.limitBox}>
            <Text style={styles.limitText}>{`MAX ${MAX_TAGS}`}</Text>
          </View>
        )}
      </View>
      <Text style={styles.hint}>{hints[Math.min(count, hints.length - 1)]}</Text>
    </View>
  )
}

TagPickerFooter.displayName = 'TagPickerFooter'

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    gap: 12,
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  count: {
    fontFamily: 'BebasNeue',
    fontSize: 22,
    letterSpacing: 2,
    color: '#000',
  },
  limitBox: {
    backgroundColor: '#C0392B',
    borderWidth: 2,
    borderColor: '#000',
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  limitText: {
    fontFamily: 'BebasNeue',
    fontSize: 14,
    letterSpacing: 1,
    color: '#fff',
  },
  hint: {
    flexShrink: 1,
    fontFamily: 'SpaceMono',
    fontSize: 9,
    letterSpacing: 1,
    color: '#666',
    textAlign: 'right',
  },
})
