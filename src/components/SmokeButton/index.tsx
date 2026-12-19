import { TAG_MAP } from '@/constants/tags'
import { SmokeButtonProps } from '@/types'
import React from 'react'
import { Animated, StyleSheet, Text, TouchableOpacity, useAnimatedValue, View } from 'react-native'

// ─── Smoke Button ─────────────────────────────────────────────────────────────
// With a tag guess the face reads "+ <icon> <TAG>" instead of "ONE MORE"; everything else is the same.

export default function SmokeButton({ onPress, guess }: SmokeButtonProps) {
  const meta = guess ? TAG_MAP[guess] : null
  const GuessIcon = meta?.icon
  const buttonScale = useAnimatedValue(1)
  const flashOpacity = useAnimatedValue(0)

  const handlePress = async (): Promise<void> => {
    // Button slam
    Animated.sequence([
      Animated.timing(buttonScale, {
        toValue: 0.9,
        duration: 70,
        useNativeDriver: true,
      }),
      Animated.spring(buttonScale, {
        toValue: 1,
        useNativeDriver: true,
        damping: 4,
        stiffness: 300,
      }),
    ]).start()

    // Fire flash
    Animated.sequence([
      Animated.timing(flashOpacity, {
        toValue: 0.3,
        duration: 40,
        useNativeDriver: true,
      }),
      Animated.timing(flashOpacity, {
        toValue: 0,
        duration: 350,
        useNativeDriver: true,
      }),
    ]).start()

    await onPress()
  }

  return (
    <>
      <View style={styles.container}>
        <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
          <TouchableOpacity
            onPress={handlePress}
            activeOpacity={0.85}
            style={styles.button}
            accessibilityRole="button"
            accessibilityLabel={meta ? `One more, ${meta.label.toLowerCase()}` : 'One more'}
          >
            {meta && GuessIcon ? (
              <View style={styles.guess}>
                <Text style={styles.buttonText}>+</Text>
                <GuessIcon size={34} strokeWidth={3} color="#fff" />
                <Text style={styles.buttonText} numberOfLines={1} adjustsFontSizeToFit>
                  {meta.label}
                </Text>
              </View>
            ) : (
              <Text style={styles.buttonText}>{'+\nONE MORE'}</Text>
            )}
          </TouchableOpacity>
        </Animated.View>
      </View>

      {/* Fire flash overlay — covers full screen */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: '#C0392B', opacity: flashOpacity }]}
      />
    </>
  )
}

SmokeButton.displayName = 'SmokeButton'

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    width: 200,
    height: 200,
    borderRadius: 100,
    borderWidth: 3,
    borderColor: '#000',
    backgroundColor: '#C0392B',
    shadowColor: '#000',
    shadowOffset: { width: 6, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guess: {
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 20,
  },
  buttonText: {
    fontFamily: 'BebasNeue',
    fontSize: 30,
    color: '#fff',
    letterSpacing: 3,
    textAlign: 'center',
    lineHeight: 34,
  },
})
