// ─── Component Props ──────────────────────────────────────────────────────────

export interface AnimatedSplashScreenProps {
  onFinished: () => void
}

export interface CalendarSheetProps {
  visible: boolean
  selectedDateStr: string
  onDayPress: (dateStr: string) => void
  onClose: () => void
}

export interface CounterBlockProps {
  count: number
  avgGap: string
  timeSinceLast: string
}

export interface DayNavigatorProps {
  label: string
  fullDate: string
  isToday: boolean
  onPrev: () => void
  onNext: () => void
  onCalendar: () => void
}

export interface LogRowProps {
  id: string
  index: number
  time: string
  tags?: TagId[]
  gapMs: number | null
  avgGapMs: number | null
  onEdit: (id: string) => void
  onDelete: (id: string) => void
}

export interface MonthCalendarProps {
  monthData: Record<string, number>
  dailyAvg: number
}

export interface NudgeBoxProps {
  nextNotificationTime: number | null
  nudge: string | null
}

export interface NudgeTickerProps {
  nudge: string
}

export interface ScreenHeaderProps {
  showBack?: boolean
  showDate?: boolean
  onAbout?: () => void
}

export interface SmokeButtonProps {
  onPress: () => Promise<void>
  /** The tag guess for a log right now. With one, the button reads "+ <icon> <TAG>" instead of "ONE MORE". */
  guess?: TagId | null
}

export interface StatsComparisonProps {
  current: StatsComparisonData
  previous: StatsComparisonData | null
  periodLabel: string // e.g. "THIS MONTH"; empty when a surrounding title already names the period
}

export interface StatGridProps {
  stats: TStatCell[]
  /** Smaller padding and numbers, for the one-row TODAY summary. */
  compact?: boolean
}

export interface TimePickerSheetProps {
  visible: boolean
  value: Date
  onChange: (date: Date) => void
  tags?: TagId[]
  onTagsChange: (tags: TagId[]) => void
  tagsEnabled?: boolean
  onSave: () => void
  onClose: () => void
}

export interface UseSmokeLoggerProps {
  onSmoked: (updatedEntries: TLogEntry[]) => void
  onScheduled?: () => void
}

export interface WeekBarChartProps {
  data: TDayBar[]
  weekLabel: string
  currentWeekStats: TPeriodStats
  prevWeekStats: TPeriodStats | null
  onPrevWeek: () => void
  onNextWeek: () => void
  canGoNext: boolean
  onDayPress: (dateStr: string) => void
}

export interface TagPickerProps {
  value: TagId[]
  onChange: (tags: TagId[]) => void
  /** Called instead of onChange when a new tag is tapped while MAX_TAGS are already picked. */
  onLimit?: () => void
  /** Marks this tag's tile with a red GUESS box while it is picked. Only the quick-tag sheet passes it. */
  guessedTag?: TagId
}

export interface TagPickerFooterProps {
  count: number
  /** Shows the red "MAX 2" box next to the count. */
  showLimit: boolean
  /** Which sheet it sits in: 'quick' (Home, closes by swiping down) or 'edit' (History, saves with SAVE). */
  context?: 'quick' | 'edit'
}

export interface QuickTagSheetProps {
  visible: boolean
  /** The logged entry's tags; the selection starts from these each time the sheet opens. */
  initialTags: TagId[]
  showSkipNudge: boolean
  /** The tag that was guessed and logged with this entry, labelled GUESS on its tile. */
  guessedTag?: TagId
  /** DONE, backdrop tap, swipe-down and back all hand over the current selection. */
  onDone: (tags: TagId[]) => void
  onSkip: () => void
  onDisablePrompt: () => void
  onClose: () => void
}

export interface TagBadgeProps {
  tag: TagId
  color?: string
}

export interface TagBreakdownProps {
  data: TTagCount[]
}

export interface ToggleProps {
  /** Setting name; shown on the row and used as the accessibility label. */
  label: string
  value: boolean
  onChange: (value: boolean) => void
  /** Indented sub-setting row (smaller label, top divider). */
  nested?: boolean
}

// ─── Data Types ───────────────────────────────────────────────────────────────

export interface StatsComparisonData {
  dailyAvg: number
  avgGapMinutes: number | null
  avgGapLabel: string
}

export type TPeriodStats = {
  dailyAvg: number
  avgGapMinutes: number | null
  avgGapLabel: string
}

export type TDayBar = {
  label: string
  count: number
  isToday: boolean
  dateStr: string
}

export type TagId =
  | 'COFFEE'
  | 'AFTER_MEAL'
  | 'DRINKING'
  | 'SOCIAL'
  | 'WORK_BREAK'
  | 'STRESSED'
  | 'BORED'
  | 'LATE_NIGHT'
  | 'RELAXING'

/** `tags` holds 1 to MAX_TAGS tags; with no tags the key is absent, never an empty array. */
export type TLogEntry = {
  id: string
  ts: number
  tags?: TagId[]
}

export type TDayEntry = {
  date: Date
  label: string
  fullDate: string
  entries: TLogEntry[]
}

export type TTagCount = {
  tag: TagId
  count: number
  pct: number
}

export type TStatCell = {
  label: string
  value: string | number
  unit: string
  bg: string
  color?: string
  isAbove?: boolean
}

export type TWeekStats = {
  label: string
  days: TDayBar[]
}
