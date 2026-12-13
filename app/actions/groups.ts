"use server"

import { randomBytes } from "node:crypto"

import { revalidatePath } from "next/cache"

import { getCurrentUser } from "@/lib/auth"
import { query, queryOne } from "@/lib/db"
import { getGroupRole } from "@/lib/groups"

export type GroupResult = { ok: boolean; error?: string; id?: number }

const LOGIN_ERROR = "ابتدا وارد شو"
const MAX_GROUPS_PER_USER = 50
const MAX_TASKS_PER_GROUP = 200

function groupId(v: unknown): number | null {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : null
}

function refreshGroup(id: number) {
  revalidatePath("/groups")
  revalidatePath(`/g/${id}`)
  revalidatePath("/")
}

export async function createGroupAction(name: string): Promise<GroupResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: LOGIN_ERROR }

  const clean = String(name ?? "").trim().replace(/\s+/g, " ")
  if (clean.length < 1 || clean.length > 40) {
    return { ok: false, error: "نام گروه باید بین ۱ تا ۴۰ کاراکتر باشد" }
  }
  const count = await queryOne<{ c: number }>(
    "SELECT COUNT(*)::int AS c FROM focus_group_members WHERE user_id = $1",
    [user.id]
  )
  if ((count?.c ?? 0) >= MAX_GROUPS_PER_USER) return { ok: false, error: "به سقف تعداد گروه‌ها رسیدی" }

  const code = randomBytes(5).toString("hex").toUpperCase()
  const rows = await query<{ id: number }>(
    `WITH g AS (
       INSERT INTO focus_groups (name, owner_id, invite_code)
       VALUES ($1::text, $2::int, $3::text) RETURNING id
     ), m AS (
       INSERT INTO focus_group_members (group_id, user_id)
       SELECT g.id, $2::int FROM g RETURNING group_id
     )
     SELECT group_id AS id FROM m`,
    [clean, user.id, code]
  )
  revalidatePath("/groups")
  return { ok: true, id: rows[0]?.id }
}

export async function joinGroupAction(code: string): Promise<GroupResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: LOGIN_ERROR }

  const clean = String(code ?? "").trim().toUpperCase()
  if (!/^[0-9A-F]{10}$/.test(clean)) return { ok: false, error: "کد دعوت معتبر نیست" }

  const group = await queryOne<{ id: number }>("SELECT id FROM focus_groups WHERE invite_code = $1", [clean])
  if (!group) return { ok: false, error: "گروهی با این کد پیدا نشد" }

  await query(
    "INSERT INTO focus_group_members (group_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
    [group.id, user.id]
  )
  revalidatePath("/groups")
  return { ok: true, id: group.id }
}

export async function leaveGroupAction(rawId: number): Promise<GroupResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: LOGIN_ERROR }
  const id = groupId(rawId)
  if (!id) return { ok: false, error: "گروه پیدا نشد" }

  const role = await getGroupRole(user.id, id)
  if (!role) return { ok: false, error: "گروه پیدا نشد" }
  if (role === "owner") {
    return { ok: false, error: "سازنده‌ی گروه نمی‌تواند خارج شود؛ اگر می‌خواهی گروه تمام شود، آن را حذف کن" }
  }

  await query("DELETE FROM active_timers WHERE user_id = $1 AND group_id = $2", [user.id, id])
  await query("DELETE FROM focus_group_members WHERE group_id = $1 AND user_id = $2", [id, user.id])
  refreshGroup(id)
  return { ok: true }
}

export async function removeMemberAction(rawId: number, targetUserId: number): Promise<GroupResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: LOGIN_ERROR }
  const id = groupId(rawId)
  const target = groupId(targetUserId)
  if (!id || !target) return { ok: false, error: "درخواست نامعتبر است" }

  const role = await getGroupRole(user.id, id)
  if (role !== "owner") return { ok: false, error: "فقط سازنده‌ی گروه می‌تواند عضو حذف کند" }
  if (target === user.id) return { ok: false, error: "نمی‌توانی خودت را حذف کنی" }

  await query("DELETE FROM active_timers WHERE user_id = $1 AND group_id = $2", [target, id])
  await query("DELETE FROM focus_group_members WHERE group_id = $1 AND user_id = $2", [id, target])
  refreshGroup(id)
  return { ok: true }
}

/** حذف گروه: تسک‌ها و عضویت‌ها پاک می‌شوند، ولی نشست‌های ثبت‌شده با نام گروه در پروفایل‌ها می‌مانند */
export async function deleteGroupAction(rawId: number): Promise<GroupResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: LOGIN_ERROR }
  const id = groupId(rawId)
  if (!id) return { ok: false, error: "گروه پیدا نشد" }

  const role = await getGroupRole(user.id, id)
  if (role !== "owner") return { ok: false, error: "فقط سازنده‌ی گروه می‌تواند آن را حذف کند" }

  await query("DELETE FROM active_timers WHERE group_id = $1", [id])
  await query("DELETE FROM focus_groups WHERE id = $1 AND owner_id = $2", [id, user.id])
  refreshGroup(id)
  return { ok: true }
}

export async function addGroupTaskAction(rawId: number, title: string): Promise<GroupResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: LOGIN_ERROR }
  const id = groupId(rawId)
  if (!id) return { ok: false, error: "گروه پیدا نشد" }

  const role = await getGroupRole(user.id, id)
  if (!role) return { ok: false, error: "گروه پیدا نشد" }

  const clean = String(title ?? "").trim().replace(/\s+/g, " ")
  if (clean.length < 1 || clean.length > 80) {
    return { ok: false, error: "نام تسک باید بین ۱ تا ۸۰ کاراکتر باشد" }
  }
  const count = await queryOne<{ c: number }>(
    "SELECT COUNT(*)::int AS c FROM focus_group_tasks WHERE group_id = $1 AND archived_at IS NULL",
    [id]
  )
  if ((count?.c ?? 0) >= MAX_TASKS_PER_GROUP) return { ok: false, error: "تعداد تسک‌های گروه به سقف رسیده" }

  await query(
    "INSERT INTO focus_group_tasks (group_id, title, created_by) VALUES ($1, $2, $3)",
    [id, clean, user.id]
  )
  refreshGroup(id)
  return { ok: true }
}

/** بایگانی تسک گروهی: فقط سازنده‌ی تسک یا سازنده‌ی گروه */
export async function archiveGroupTaskAction(rawTaskId: number): Promise<GroupResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: LOGIN_ERROR }
  const taskId = groupId(rawTaskId)
  if (!taskId) return { ok: false, error: "تسک پیدا نشد" }

  const task = await queryOne<{ group_id: number; created_by: number | null }>(
    "SELECT group_id, created_by FROM focus_group_tasks WHERE id = $1 AND archived_at IS NULL",
    [taskId]
  )
  if (!task) return { ok: false, error: "تسک پیدا نشد" }

  const role = await getGroupRole(user.id, task.group_id)
  if (!role) return { ok: false, error: "تسک پیدا نشد" }
  if (role !== "owner" && task.created_by !== user.id) {
    return { ok: false, error: "فقط سازنده‌ی تسک یا سازنده‌ی گروه می‌تواند آن را بایگانی کند" }
  }

  await query("UPDATE focus_group_tasks SET archived_at = now() WHERE id = $1", [taskId])
  refreshGroup(task.group_id)
  return { ok: true }
}
