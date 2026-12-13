export type TimerMode = "focus" | "short" | "long"

export type TimerState = {
  mode: TimerMode
  taskId: number | null
  groupTaskId: number | null
  /** توضیح نشست؛ فقط برای صاحبش نمایش داده می‌شود */
  note: string | null
  durationSec: number
  /** میلی‌ثانیه‌ی زمان طی‌شده قبل از آخرین مکث */
  elapsedBeforeMs: number
  /** زمان (epoch ms سرور) شروع آخرین بازه‌ی اجرا؛ null یعنی مکث */
  runStartedAt: number | null
  startedAt: number
}

export type TimerResult = {
  timer: TimerState | null
  serverNow: number
  completed?: boolean
  error?: string
}

export type LiveItem = {
  username: string
  mode: TimerMode
  title: string
  groupName: string | null
  isPrivate: boolean
  durationSec: number
  elapsedBeforeMs: number
  runStartedAt: number | null
  hidden: boolean
  clock: string | null
}

export type DayPoint = {
  day: string
  label: string
  fullLabel: string
  minutes: number
}

export type SessionItem = {
  id: number
  day: string
  start: string
  end: string
  minutes: number
  title: string
  isPrivate: boolean
  groupName: string | null
  /** فقط برای صاحب نشست مقدار دارد */
  note: string | null
}

export type ProfileTotals = {
  todaySec: number
  weekSec: number
  hundredSec: number
  allTimeSec: number
  allCount: number
  streak: number
  bestSec: number
}
