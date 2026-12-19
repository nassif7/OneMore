import { ConfirmModal, ScreenHeader, Toggle } from '@/components'
import useQuickTagPromptEnabled from '@/hooks/useQuickTagPromptEnabled'
import useTagsEnabled from '@/hooks/useTagsEnabled'
import { clearDemoData, seedDemoData, seedLegacyGuessDemo } from '@/services/devSeed'
import { clearAllData } from '@/services/storage'
import { syncWidget } from '@/services/widget'
import { router } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { Globe, RotateCcw } from 'lucide-react-native'
import React, { useEffect, useState } from 'react'
import { Alert, Animated, Linking, Platform, StyleSheet, Text, TouchableOpacity, useAnimatedValue, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const PROJECTS_URL = 'https://studio.nassif.pro/en'
const PRIVACY_URL = 'https://studio.nassif.pro/en/projects/onemore/privacy'

export default function AboutScreen() {
  const [resetVisible, setResetVisible] = useState(false)
  const { enabled: tagsEnabled, setEnabled: setTagsEnabled } = useTagsEnabled()
  const { enabled: quickPromptEnabled, setEnabled: setQuickPromptEnabled } = useQuickTagPromptEnabled()
  const { bottom } = useSafeAreaInsets()
  const cursorOpacity = useAnimatedValue(1)

  const handleSeedDemo = async () => {
    try {
      const seeded = await seedDemoData()
      syncWidget()
      Alert.alert('DEMO DATA', seeded > 0 ? `Filled in ${seeded} empty day(s).` : 'No empty days in range — nothing added.')
    } catch (error) {
      console.error('[AboutScreen] Failed to seed demo data:', error)
      Alert.alert('ERROR', 'Failed to seed demo data.')
    }
  }

  const handleClearDemo = async () => {
    try {
      await clearDemoData()
      syncWidget()
      Alert.alert('DEMO DATA', 'Removed.')
    } catch (error) {
      console.error('[AboutScreen] Failed to clear demo data:', error)
      Alert.alert('ERROR', 'Failed to clear demo data.')
    }
  }

  const handleSeedLegacyGuess = () => {
    Alert.alert('SEED GUESS DEMO (LEGACY)', 'This deletes ALL logs, then writes 28 days in the old single-tag format.', [
      { text: 'CANCEL', style: 'cancel' },
      {
        text: 'SEED',
        style: 'destructive',
        onPress: async () => {
          try {
            const days = await seedLegacyGuessDemo()
            syncWidget()
            Alert.alert('DEMO DATA', `Wrote ${days} day(s) in the old format. Home should guess COFFEE now.`)
          } catch (error) {
            console.error('[AboutScreen] Failed to seed legacy guess demo:', error)
            Alert.alert('ERROR', 'Failed to seed legacy guess demo.')
          }
        },
      },
    ])
  }

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(cursorOpacity, { toValue: 0, duration: 500, useNativeDriver: false }),
        Animated.timing(cursorOpacity, { toValue: 1, duration: 500, useNativeDriver: false }),
      ])
    ).start()
  }, [cursorOpacity])

  const handleResetConfirm = async () => {
    try {
      await clearAllData()
      syncWidget()
      setResetVisible(false)
      router.replace('/')
    } catch (error) {
      console.error('[AboutScreen] Failed to reset data:', error)
      Alert.alert('ERROR', 'Failed to reset. Please try again.')
      setResetVisible(false)
    }
  }

  return (
    <View style={styles.container}>
      <ScreenHeader showBack />

      <View style={styles.content}>
        <View style={styles.card}>
          <Text style={styles.appName}>ONEMORE</Text>
          <Text style={styles.tagline}>NO GUILT. JUST COUNTS.</Text>
          <Text style={styles.description}>
            A simple cigarette tracker. No ads, no accounts, no data leaving your phone. Built by one person, for people who want to be honest with themselves.
          </Text>
        </View>

        <View style={styles.settingsSection}>
          <Text style={styles.settingsTitle}>SETTINGS</Text>
          <Toggle label="MOOD TAGS" value={tagsEnabled} onChange={setTagsEnabled} />
          {tagsEnabled && <Toggle label="ASK AFTER LOGGING" nested value={quickPromptEnabled} onChange={setQuickPromptEnabled} />}
        </View>

        <TouchableOpacity style={styles.kofiButton} onPress={() => Linking.openURL(PROJECTS_URL)}>
          <Globe size={18} color="#fff" strokeWidth={2.5} />
          <Text style={styles.kofiText}>MORE FROM THE DEVELOPER</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.resetButton} onPress={() => setResetVisible(true)}>
          <RotateCcw size={18} color="#fff" strokeWidth={3} />
          <Text style={styles.resetText}>RESET ALL DATA</Text>
        </TouchableOpacity>

        {__DEV__ && (
          <View style={styles.devSection}>
            <Text style={styles.devTitle}>DEV — SCREENSHOT DATA (LOCAL ONLY)</Text>
            <View style={styles.devButtons}>
              <TouchableOpacity style={styles.devButton} onPress={handleSeedDemo}>
                <Text style={styles.devButtonText}>SEED DEMO DATA</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.devButton} onPress={handleClearDemo}>
                <Text style={styles.devButtonText}>CLEAR DEMO DATA</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={[styles.devButton, styles.devButtonWide]} onPress={handleSeedLegacyGuess}>
              <Text style={styles.devButtonText}>SEED GUESS DEMO (LEGACY)</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={{ flex: 1 }} />

        <View style={styles.terminal}>
          <Text style={styles.intentionText}>{'> '}Built with intention, shipped with hope</Text>
          <Animated.Text style={[styles.cursor, { opacity: cursorOpacity }]}>█</Animated.Text>
        </View>

        <View style={[styles.footer, { paddingBottom: 32 + (Platform.OS === 'android' ? bottom : 0) }]}>
          <Text style={styles.footerText}>Made by n|N</Text>
          <TouchableOpacity onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)}>
            <Text style={styles.privacyLink}>Privacy Policy</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ConfirmModal
        visible={resetVisible}
        title="RESET ALL DATA?"
        body="This will permanently delete all your logs. This cannot be undone."
        confirmLabel="RESET"
        onConfirm={handleResetConfirm}
        onCancel={() => setResetVisible(false)}
      />
    </View>
  )
}

AboutScreen.displayName = 'AboutScreen'

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F0E8',
  },
  content: {
    flex: 1,
    padding: 20,
    gap: 20,
  },
  card: {
    borderWidth: 3,
    borderColor: '#000',
    backgroundColor: '#fff',
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 6, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 6,
  },
  appName: {
    fontFamily: 'BebasNeue',
    fontSize: 52,
    letterSpacing: 4,
    color: '#000',
    lineHeight: 52,
  },
  tagline: {
    fontFamily: 'SpaceMono',
    fontSize: 10,
    color: '#555',
    letterSpacing: 2,
    marginBottom: 16,
  },
  description: {
    fontFamily: 'SpaceMono',
    fontSize: 11,
    color: '#333',
    lineHeight: 20,
    letterSpacing: 0.5,
  },
  settingsSection: {
    borderWidth: 3,
    borderColor: '#000',
    backgroundColor: '#fff',
  },
  settingsTitle: {
    fontFamily: 'SpaceMono',
    fontSize: 10,
    letterSpacing: 3,
    color: '#666',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 4,
  },
  kofiButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#000',
    borderWidth: 3,
    borderColor: '#C0392B',
    paddingVertical: 14,
    shadowColor: '#C0392B',
    shadowOffset: { width: 6, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 6,
  },
  kofiText: {
    fontFamily: 'BebasNeue',
    fontSize: 20,
    letterSpacing: 2,
    color: '#fff',
  },
  kofiSub: {
    fontFamily: 'SpaceMono',
    fontSize: 10,
    color: '#666',
    letterSpacing: 1,
    textAlign: 'center',
    lineHeight: 16,
    marginTop: -8,
  },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#C0392B',
    borderWidth: 3,
    borderColor: '#000',
    paddingVertical: 14,
    shadowColor: '#000',
    shadowOffset: { width: 6, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 6,
  },
  resetText: {
    fontFamily: 'BebasNeue',
    fontSize: 20,
    letterSpacing: 2,
    color: '#fff',
  },
  devSection: {
    borderWidth: 2,
    borderColor: '#999',
    borderStyle: 'dashed',
    padding: 12,
    gap: 8,
  },
  devTitle: {
    fontFamily: 'SpaceMono',
    fontSize: 8,
    letterSpacing: 1,
    color: '#999',
  },
  devButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  devButton: {
    flex: 1,
    borderWidth: 2,
    borderColor: '#999',
    paddingVertical: 8,
    alignItems: 'center',
  },
  devButtonWide: {
    flex: 0, // full width under the row, sized by its text
  },
  devButtonText: {
    fontFamily: 'BebasNeue',
    fontSize: 13,
    letterSpacing: 1,
    color: '#666',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerText: {
    fontFamily: 'SpaceMono',
    fontSize: 10,
    color: '#999',
    letterSpacing: 1,
  },
  terminal: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    backgroundColor: '#0D0D0D',
    borderWidth: 2,
    borderColor: '#27AE60',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  intentionText: {
    fontFamily: 'SpaceMono',
    fontSize: 10,
    color: '#27AE60',
    letterSpacing: 1,
  },
  cursor: {
    fontFamily: 'SpaceMono',
    fontSize: 10,
    color: '#27AE60',
    lineHeight: 14,
  },
  privacyLink: {
    fontFamily: 'SpaceMono',
    fontSize: 10,
    color: '#000',
    letterSpacing: 1,
    textDecorationLine: 'underline',
  },
})
