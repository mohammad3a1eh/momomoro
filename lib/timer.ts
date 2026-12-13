import { query, queryOne } from "@/lib/db"
import type { User } from "@/lib/auth"
import type { TimerMode, TimerResult, TimerState } from "@/lib/timer-types"

export type TaskSelection = { kind: "task"; id: number } | { kind: "group"; id: number }

type Row = {
  mode: string
  task_id: number | null
  group_id: number | null
  group_name: string | null
  group_task_id: number | null
  group_task_title: string | null
  note: string | null
  duration_sec: number
  started_ms: number
  run_started_ms: number | null
  elapsed_before_ms: number
  now_ms: number
}

const SELECT = `
  SELECT mode, task_id, group_id, group_name, group_task_id, group_task_title, note, duration_sec,
         (extract(epoch from started_at) * 1000)::float8 AS started_ms,
         (extract(epoch from run_started_at) * 1000)::float8 AS run_started_ms,
         elapsed_before_ms::float8 AS elapsed_before_ms,
         (extract(epoch from now()) * 1000)::float8 AS now_ms
    FROM active_timers WHERE user_id = $1`

function elapsedMs(row: Row): number {
  return row.elapsed_before_ms + (row.run_started_ms != null ? row.now_ms - row.run_started_ms : 0)
}

function toState(row: Row): TimerState {
  return {
    mode: row.mode as TimerMode,
    taskId: row.task_id,
    groupTaskId: row.group_task_id,
    note: row.note,
    durationSec: row.duration_sec,
    elapsedBeforeMs: row.elapsed_before_ms,
    runStartedAt: row.run_started_ms,
    startedAt: row.started_ms,
  }
}

async function logFocus(userId: number, row: Row, seconds: number) {
  await query(
    `INSERT INTO focus_sessions (user_id, task_id, started_at, seconds, note, group_id, group_name, group_task_id, group_task_title)
     VALUES ($1, $2, to_timestamp($3::float8 / 1000.0), $4, $5, $6, $7, $8, $9)`,
    [
      userId,
      row.task_id,
      row.started_ms,
      seconds,
      row.note,
      row.group_id,
      row.group_name,
      row.group_task_id,
      row.group_task_title,
    ]
  )
}

/** وضعیت فعلی؛ اگر زمانش تمام شده باشد ثبت و پاک می‌شود */
export async function readTimer(userId: number): Promise<TimerResult> {
  const row = await queryOne<Row>(SELECT, [userId])
  if (!row) return { timer: null, serverNow: Date.now() }
  if (row.run_started_ms != null && elapsedMs(row) >= row.duration_sec * 1000) {
    const claimed = await query("DELETE FROM active_timers WHERE user_id = $1 RETURNING user_id", [userId])
    if (claimed.length > 0 && row.mode === "focus") {
      await logFocus(userId, row, row.duration_sec)
    }
    return { timer: null, serverNow: row.now_ms, completed: true }
  }
  return { timer: toState(row), serverNow: row.now_ms }
}

export async function startTimer(
  user: User,
  mode: TimerMode,
  selection: TaskSelection | null,
  note: string
): Promise<TimerResult> {
  const minutes =
    mode === "focus" ? user.focusMinutes : mode === "short" ? user.shortBreakMinutes : user.longBreakMinutes

  const cleanNote = mode === "focus" ? note.trim().slice(0, 300) || null : null

  let taskId: number | null = null
  let groupTaskId: number | null = null
  let groupId: number | null = null
  let groupName: string | null = null
  let groupTaskTitle: string | null = null

  if (mode === "focus" && selection) {
    if (selection.kind === "task") {
      const t = await queryOne<{ id: number }>(
        "SELECT id FROM tasks WHERE id = $1 AND user_id = $2 AND archived_at IS NULL",
        [selection.id, user.id]
      )
      if (!t) return { ...(await readTimer(user.id)), error: "این تسک پیدا نشد" }
      taskId = t.id
    } else {
      // فقط اعضای گروه می‌توانند از تسک گروهی استفاده کنند
      const gt = await queryOne<{ id: number; title: string; group_id: number; name: string }>(
        `SELECT gt.id, gt.title, g.id AS group_id, g.name
           FROM focus_group_tasks gt
           JOIN focus_groups g ON g.id = gt.group_id
           JOIN focus_group_members m ON m.group_id = g.id AND m.user_id = $2
          WHERE gt.id = $1 AND gt.archived_at IS NULL`,
        [selection.id, user.id]
      )
      if (!gt) return { ...(await readTimer(user.id)), error: "این تسک گروهی پیدا نشد" }
      groupTaskId = gt.id
      groupId = gt.group_id
      groupName = gt.name
      groupTaskTitle = gt.title
    }
  }

  await stopTimer(user.id) // اگر تایمر قبلی هست، ثبت و پاک شود
  await query(
    `INSERT INTO active_timers (user_id, mode, task_id, duration_sec, started_at, run_started_at, elapsed_before_ms, updated_at,
                                note, group_id, group_name, group_task_id, group_task_title)
     VALUES ($1, $2, $3, $4, now(), now(), 0, now(), $5, $6, $7, $8, $9)
     ON CONFLICT (user_id) DO UPDATE SET
       mode = EXCLUDED.mode, task_id = EXCLUDED.task_id, duration_sec = EXCLUDED.duration_sec,
       started_at = now(), run_started_at = now(), elapsed_before_ms = 0, updated_at = now(),
       note = EXCLUDED.note, group_id = EXCLUDED.group_id, group_name = EXCLUDED.group_name,
       group_task_id = EXCLUDED.group_task_id, group_task_title = EXCLUDED.group_task_title`,
    [user.id, mode, taskId, minutes * 60, cleanNote, groupId, groupName, groupTaskId, groupTaskTitle]
  )
  return readTimer(user.id)
}

export async function pauseTimer(userId: number): Promise<TimerResult> {
  await query(
    `UPDATE active_timers
        SET elapsed_before_ms = elapsed_before_ms + (extract(epoch from now() - run_started_at) * 1000)::bigint,
            run_started_at = NULL, updated_at = now()
      WHERE user_id = $1 AND run_started_at IS NOT NULL`,
    [userId]
  )
  return readTimer(userId)
}

export async function resumeTimer(userId: number): Promise<TimerResult> {
  await query(
    "UPDATE active_timers SET run_started_at = now(), updated_at = now() WHERE user_id = $1 AND run_started_at IS NULL",
    [userId]
  )
  return readTimer(userId)
}

/** توقف دستی؛ اگر تمرکز حداقل یک دقیقه بوده، همان مقدار ثبت می‌شود */
export async function stopTimer(userId: number): Promise<TimerResult> {
  const row = await queryOne<Row>(SELECT, [userId])
  if (row) {
    const claimed = await query("DELETE FROM active_timers WHERE user_id = $1 RETURNING user_id", [userId])
    if (claimed.length > 0 && row.mode === "focus") {
      const el = elapsedMs(row)
      if (el >= 60_000) {
        await logFocus(userId, row, Math.min(row.duration_sec, Math.round(el / 1000)))
      }
    }
  }
  return { timer: null, serverNow: Date.now() }
}

/** کلاینت وقتی شمارش معکوس تمام شد صدا می‌زند */
export async function finishTimer(userId: number): Promise<TimerResult> {
  const row = await queryOne<Row>(SELECT, [userId])
  if (!row) return { timer: null, serverNow: Date.now() }
  if (row.run_started_ms != null && elapsedMs(row) >= row.duration_sec * 1000 - 3000) {
    const claimed = await query("DELETE FROM active_timers WHERE user_id = $1 RETURNING user_id", [userId])
    if (claimed.length > 0 && row.mode === "focus") {
      await logFocus(userId, row, row.duration_sec)
    }
    return { timer: null, serverNow: row.now_ms, completed: true }
  }
  return { timer: toState(row), serverNow: row.now_ms }
}
