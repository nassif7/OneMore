import { MAX_TAGS } from '@/constants/tags'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AccessibilityInfo } from 'react-native'

const LIMIT_FLASH_MS = 1200

/**
 * The "MAX 2" flash shown when a tap past the limit is ignored: visible for about 1.2s and
 * announced to screen readers. Pass `flashLimit` to TagPicker's onLimit.
 */
export default function useTagLimitFlash() {
  const [showLimit, setShowLimit] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  const flashLimit = useCallback(() => {
    setShowLimit(true)
    AccessibilityInfo.announceForAccessibility(`Max ${MAX_TAGS} tags`)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setShowLimit(false), LIMIT_FLASH_MS)
  }, [])

  return { showLimit, flashLimit }
}
