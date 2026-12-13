import { query } from "@/lib/db"
import { NO_TASK_TITLE } from "@/lib/stats"
import { dayKey, shiftDay } from "@/lib/time"
import { jalaliToDay } from "@/lib/jalali"

export type RangeParams = { range?: string; from?: string; to?: string; user?: string }
export type Range = { from: string; to: string; preset: "today" | "7" | "30" | "custom" }

/** بازه‌ی گزارش: میانبر (امروز / ۷ / ۳۰ روز) یا تاریخ شمسی دستی؛ پیش‌فرض ۷ روز اخیر */
export function resolveRange(sp: RangeParams, tz: string): Range {
  const today = dayKey(new Date(), tz)
  if (sp.range === "today") return { from: today, to: today, preset: "today" }
  if (sp.range === "30") return { from: shiftDay(today, -29), to: today, preset: "30" }
  if (sp.range === "7") return { from: shiftDay(today, -6), to: today, preset: "7" }
  if (sp.range === "custom") {
    const f = jalaliToDay(sp.from ?? "")
    const t = jalaliToDay(sp.to ?? "")
    if (f && t) {
      const [from, to] = f <= t ? [f, t] : [t, f]
      return { from, to, preset: "custom" }
    }
  }
  return { from: shiftDay(today, -6), to: today, preset: "7" }
}

type SessionRow = {
  id: number
  user_id: number
  username: string
  day: string
  start: string
  end: string
  seconds: number
  note: string | null
  task_id: number | null
  task_title: string | null
  group_id: number | null
  group_name: string | null
  group_task_id: number | null
  group_task_title: string | null
}

async function fetchSessions(opts: {
  tz: string
  range: Range
  userId?: number
  groupId?: number
}): Promise<SessionRow[]> {
  return query<SessionRow>(
    `SELECT fs.id, fs.user_id, u.username,
            to_char(fs.started_at AT TIME ZONE $1, 'YYYY-MM-DD') AS day,
            to_char(fs.started_at AT TIME ZONE $1, 'HH24:MI') AS start,
            to_char((fs.started_at + fs.seconds * interval '1 second') AT TIME ZONE $1, 'HH24:MI') AS "end",
            fs.seconds, fs.note, fs.task_id, t.title AS task_title,
            fs.group_id, fs.group_name, fs.group_task_id, fs.group_task_title
       FROM focus_sessions fs
       JOIN users u ON u.id = fs.user_id
       LEFT JOIN tasks t ON t.id = fs.task_id
      WHERE (fs.started_at AT TIME ZONE $1)::date BETWEEN $2::date AND $3::date
        AND ($4::int IS NULL OR fs.user_id = $4::int)
        AND ($5::int IS NULL OR fs.group_id = $5::int)
      ORDER BY fs.started_at DESC
      LIMIT 10000`,
    [opts.tz, opts.range.from, opts.range.to, opts.userId ?? null, opts.groupId ?? null]
  )
}

export type ReportSession = {
  id: number
  day: string
  start: string
  end: string
  seconds: number
  note: string | null
}

export type ReportTask = {
  key: string
  title: string
  groupName: string | null
  seconds: number
  count: number
  sessions: ReportSession[]
}

/** گزارش شخصی: همه‌ی نشست‌های خود کاربر (شخصی و گروهی) همراه با توضیح‌ها */
export async function getPersonalReport(userId: number, tz: string, range: Range) {
  const rows = await fetchSessions({ tz, range, userId })
  const map = new Map<string, ReportTask>()
  let totalSec = 0

  for (const r of rows) {
    const isGroup = r.group_id != null
    const key = isGroup ? `g:${r.group_task_id ?? r.group_task_title}:${r.group_id}` : `t:${r.task_id ?? "none"}`
    let task = map.get(key)
    if (!task) {
      task = {
        key,
        title: isGroup ? (r.group_task_title ?? "تسک گروهی") : (r.task_title ?? NO_TASK_TITLE),
        groupName: isGroup ? r.group_name : null,
        seconds: 0,
        count: 0,
        sessions: [],
      }
      map.set(key, task)
    }
    task.seconds += r.seconds
    task.count += 1
    task.sessions.push({ id: r.id, day: r.day, start: r.start, end: r.end, seconds: r.seconds, note: r.note })
    totalSec += r.seconds
  }

  const tasks = [...map.values()].sort((a, b) => b.seconds - a.seconds)
  return { totalSec, count: rows.length, tasks }
}

export type GroupReport = {
  totalSec: number
  count: number
  tasks: { key: string; title: string; seconds: number; count: number }[]
  members: { id: number; username: string; seconds: number; count: number }[]
}

/** گزارش گروه: فقط جمع‌ها (بدون توضیح‌ها که خصوصی‌اند) */
export async function getGroupReport(
  groupId: number,
  tz: string,
  range: Range,
  userId?: number
): Promise<GroupReport> {
  const rows = await fetchSessions({ tz, range, groupId, userId })
  const tasks = new Map<string, GroupReport["tasks"][number]>()
  const members = new Map<number, GroupReport["members"][number]>()
  let totalSec = 0

  for (const r of rows) {
    const tKey = String(r.group_task_id ?? r.group_task_title ?? "?")
    const t = tasks.get(tKey) ?? { key: tKey, title: r.group_task_title ?? "تسک گروهی", seconds: 0, count: 0 }
    t.seconds += r.seconds
    t.count += 1
    tasks.set(tKey, t)

    const m = members.get(r.user_id) ?? { id: r.user_id, username: r.username, seconds: 0, count: 0 }
    m.seconds += r.seconds
    m.count += 1
    members.set(r.user_id, m)

    totalSec += r.seconds
  }

  return {
    totalSec,
    count: rows.length,
    tasks: [...tasks.values()].sort((a, b) => b.seconds - a.seconds),
    members: [...members.values()].sort((a, b) => b.seconds - a.seconds),
  }
}

/** آمار کل هر تسک گروهی (بدون محدودیت بازه) */
export async function getGroupTaskStats(groupId: number): Promise<Map<number, { seconds: number; count: number }>> {
  const rows = await query<{ id: number; seconds: number; count: number }>(
    `SELECT group_task_id AS id, COALESCE(SUM(seconds), 0)::int AS seconds, COUNT(*)::int AS count
       FROM focus_sessions
      WHERE group_id = $1 AND group_task_id IS NOT NULL
      GROUP BY group_task_id`,
    [groupId]
  )
  return new Map(rows.map((r) => [r.id, { seconds: r.seconds, count: r.count }]))
}

/** اعضایی که الان روی تسک‌های گروه در حال تمرکزند */
export async function getGroupActive(groupId: number): Promise<{ taskId: number; username: string }[]> {
  const rows = await query<{ task_id: number; username: string }>(
    `SELECT a.group_task_id AS task_id, u.username
       FROM active_timers a
       JOIN users u ON u.id = a.user_id
      WHERE a.group_id = $1 AND a.mode = 'focus' AND a.group_task_id IS NOT NULL
        AND a.run_started_at IS NOT NULL
        AND a.run_started_at + ((a.duration_sec * 1000 - a.elapsed_before_ms)::float8 * interval '1 millisecond') > now()`,
    [groupId]
  )
  return rows.map((r) => ({ taskId: r.task_id, username: r.username }))
}
