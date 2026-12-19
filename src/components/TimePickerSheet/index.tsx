import TagPicker from '@/components/TagPicker'
import TagPickerFooter from '@/components/TagPickerFooter'
import useTagLimitFlash from '@/hooks/useTagLimitFlash'
import { formatTime } from '@/services/stats'
import { TimePickerSheetProps } from '@/types'
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker'
import React, { useEffect, useState } from 'react'
import { Modal, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native'

// ─── Time Picker Sheet ────────────────────────────────────────────────────────
// On iOS the picker renders inline (display="spinner"). On Android,
// display="default" opens the system time dialog as a real OS-level popup —
// it can't be embedded — so it's only mounted on demand, triggered by a
// styled time button, and unmounts itself once a value is picked or dismissed.

export default function TimePickerSheet({
  visible,
  value,
  onChange,
  tags,
  onTagsChange,
  tagsEnabled = true,
  onSave,
  onClose,
}: TimePickerSheetProps) {
  const [showAndroidPicker, setShowAndroidPicker] = useState(false)
  const { showLimit, flashLimit } = useTagLimitFlash()

  useEffect(() => {
    if (visible) setShowAndroidPicker(false)
  }, [visible])

  const handleChange = (_event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') setShowAndroidPicker(false)
    if (date) onChange(date)
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.handle} />

        <View style={styles.header}>
          <Text style={styles.title}>EDIT ENTRY</Text>
          <TouchableOpacity onPress={onSave} style={styles.saveButton}>
            <Text style={styles.saveButtonText}>SAVE</Text>
          </TouchableOpacity>
        </View>

        {Platform.OS === 'ios' ? (
          <DateTimePicker value={value} mode="time" display="spinner" onChange={handleChange} style={styles.picker} textColor="#000" />
        ) : (
          <>
            <TouchableOpacity style={styles.androidTimeButton} onPress={() => setShowAndroidPicker(true)}>
              <Text style={styles.androidTimeButtonText}>{formatTime(value.getTime())}</Text>
            </TouchableOpacity>
            {showAndroidPicker && <DateTimePicker value={value} mode="time" display="default" onChange={handleChange} />}
          </>
        )}

        {tagsEnabled && (
          <>
            <Text style={styles.sectionLabel}>TAG</Text>
            <TagPicker value={tags ?? []} onChange={onTagsChange} onLimit={flashLimit} />
            <TagPickerFooter count={tags?.length ?? 0} showLimit={showLimit} context="edit" />
          </>
        )}
      </View>
    </Modal>
  )
}

TimePickerSheet.displayName = 'TimePickerSheet'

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
  saveButton: {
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
  saveButtonText: {
    fontFamily: 'BebasNeue',
    fontSize: 18,
    letterSpacing: 2,
    color: '#C0392B',
  },
  picker: {
    width: '100%',
  },
  androidTimeButton: {
    borderWidth: 3,
    borderColor: '#000',
    backgroundColor: '#fff',
    paddingVertical: 16,
    alignItems: 'center',
  },
  androidTimeButtonText: {
    fontFamily: 'BebasNeue',
    fontSize: 36,
    letterSpacing: 3,
    color: '#000',
  },
  sectionLabel: {
    fontFamily: 'SpaceMono',
    fontSize: 10,
    letterSpacing: 3,
    color: '#666',
    marginTop: 8,
    marginBottom: 12,
  },
})
