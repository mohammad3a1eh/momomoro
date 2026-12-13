import { query, queryOne } from "@/lib/db"

export type GroupRole = "owner" | "member"

/** نقش کاربر در گروه؛ null یعنی عضو نیست (گروه برای غیرعضو وجود ندارد) */
export async function getGroupRole(userId: number, groupId: number): Promise<GroupRole | null> {
  const row = await queryOne<{ is_owner: boolean }>(
    `SELECT (g.owner_id = $1::int) AS is_owner
       FROM focus_group_members m
       JOIN focus_groups g ON g.id = m.group_id
      WHERE m.user_id = $1::int AND m.group_id = $2::int`,
    [userId, groupId]
  )
  if (!row) return null
  return row.is_owner ? "owner" : "member"
}

export async function memberGroupIds(userId: number | null): Promise<Set<number>> {
  if (userId == null) return new Set()
  const rows = await query<{ group_id: number }>(
    "SELECT group_id FROM focus_group_members WHERE user_id = $1::int",
    [userId]
  )
  return new Set(rows.map((r) => r.group_id))
}

export type GroupWithTasks = {
  id: number
  name: string
  tasks: { id: number; title: string }[]
}

/** گروه‌های کاربر به همراه تسک‌های فعال هر گروه (برای انتخاب در تایمر) */
export async function getUserGroupsWithTasks(userId: number): Promise<GroupWithTasks[]> {
  const groups = await query<{ id: number; name: string }>(
    `SELECT g.id, g.name
       FROM focus_groups g
       JOIN focus_group_members m ON m.group_id = g.id
      WHERE m.user_id = $1::int
      ORDER BY g.name`,
    [userId]
  )
  if (groups.length === 0) return []
  const tasks = await query<{ id: number; group_id: number; title: string }>(
    `SELECT id, group_id, title
       FROM focus_group_tasks
      WHERE archived_at IS NULL AND group_id = ANY($1::int[])
      ORDER BY created_at DESC`,
    [groups.map((g) => g.id)]
  )
  return groups.map((g) => ({
    id: g.id,
    name: g.name,
    tasks: tasks.filter((t) => t.group_id === g.id).map((t) => ({ id: t.id, title: t.title })),
  }))
}
