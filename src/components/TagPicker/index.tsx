import { TAGS } from '@/constants/tags'
import { toggleTag } from '@/helpers/tags'
import { TagId, TagPickerProps } from '@/types'
import React from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'

// ─── Constants ────────────────────────────────────────────────────────────────

const COLUMNS = 3

// ─── Tag Picker ───────────────────────────────────────────────────────────────
// Multi-select, up to MAX_TAGS. Tapping a picked tile removes it; a new tile past the limit is
// ignored and onLimit is called instead. `guessedTag` puts a red GUESS box on that tile while picked.

export default function TagPicker({ value, onChange, onLimit, guessedTag }: TagPickerProps) {
  const handlePress = (id: TagId) => {
    const { tags, hitLimit } = toggleTag(value, id)
    if (hitLimit) onLimit?.()
    else onChange(tags)
  }

  return (
    <View style={styles.grid}>
      {TAGS.map((t, i) => {
        const isActive = value.includes(t.id)
        const isGuess = isActive && t.id === guessedTag
        const isLastColumn = (i + 1) % COLUMNS === 0
        const isLastRow = i >= TAGS.length - (TAGS.length % COLUMNS || COLUMNS)
        const Icon = t.icon

        return (
          <TouchableOpacity
            key={t.id}
            onPress={() => handlePress(t.id)}
            style={[styles.tile, isActive && styles.tileActive, !isLastColumn && styles.tileBorderRight, !isLastRow && styles.tileBorderBottom]}
            activeOpacity={0.8}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: isActive }}
            accessibilityLabel={t.label}
            accessibilityHint={isGuess ? 'Guessed from the time of day' : undefined}
          >
            {isGuess && (
              <View style={styles.guessBox}>
                <Text style={styles.guessText}>GUESS</Text>
              </View>
            )}
            <Icon size={24} strokeWidth={3} color={isActive ? '#fff' : '#000'} />
            <Text style={[styles.label, isActive && styles.labelActive]}>{t.label}</Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

TagPicker.displayName = 'TagPicker'

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderWidth: 2,
    borderColor: '#000',
  },
  tile: {
    width: `${100 / COLUMNS}%`,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#fff',
  },
  tileActive: {
    backgroundColor: '#000',
  },
  guessBox: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: '#C0392B',
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  guessText: {
    fontFamily: 'SpaceMono',
    fontSize: 8,
    letterSpacing: 1,
    color: '#fff',
  },
  tileBorderRight: {
    borderRightWidth: 2,
    borderColor: '#000',
  },
  tileBorderBottom: {
    borderBottomWidth: 2,
    borderColor: '#000',
  },
  label: {
    fontFamily: 'BebasNeue',
    fontSize: 11,
    letterSpacing: 1,
    color: '#000',
    textAlign: 'center',
  },
  labelActive: {
    color: '#fff',
  },
})
