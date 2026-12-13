import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowRight, BarChart3, Crown, Ticket } from "lucide-react"

import { GroupAdmin, type GroupTaskView } from "@/components/group-admin"
import { PageShell } from "@/components/page-shell"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { requireUser } from "@/lib/auth"
import { query, queryOne } from "@/lib/db"
import { fa } from "@/lib/format"
import { getGroupRole } from "@/lib/groups"
import { getGroupActive, getGroupTaskStats } from "@/lib/report"
import { formatDateFa } from "@/lib/time"

export const metadata: Metadata = { title: "گروه" }
export const dynamic = "force-dynamic"

export default async function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser()
  const { id: raw } = await params
  const id = Number(raw)
  if (!Number.isInteger(id) || id < 1) notFound()

  // غیرعضو اصلاً گروه را نمی‌بیند؛ همان پاسخ «پیدا نشد»
  const role = await getGroupRole(user.id, id)
  if (!role) notFound()

  const group = await queryOne<{ id: number; name: string; invite_code: string; created_at: Date }>(
    "SELECT id, name, invite_code, created_at FROM focus_groups WHERE id = $1",
    [id]
  )
  if (!group) notFound()

  const [members, tasks, stats, active] = await Promise.all([
    query<{ id: number; username: string; is_owner: boolean }>(
      `SELECT u.id, u.username, (g.owner_id = u.id) AS is_owner
         FROM focus_group_members m
         JOIN users u ON u.id = m.user_id
         JOIN focus_groups g ON g.id = m.group_id
        WHERE m.group_id = $1
        ORDER BY (g.owner_id = u.id) DESC, m.joined_at ASC`,
      [id]
    ),
    query<{ id: number; title: string; created_by: number | null }>(
      `SELECT id, title, created_by FROM focus_group_tasks
        WHERE group_id = $1 AND archived_at IS NULL
        ORDER BY created_at DESC`,
      [id]
    ),
    getGroupTaskStats(id),
    getGroupActive(id),
  ])

  const isOwner = role === "owner"
  const taskViews: GroupTaskView[] = tasks.map((t) => {
    const s = stats.get(t.id)
    return {
      id: t.id,
      title: t.title,
      createdBy: t.created_by,
      totalSec: s?.seconds ?? 0,
      count: s?.count ?? 0,
      activeNames: active.filter((a) => a.taskId === t.id).map((a) => a.username),
    }
  })

  return (
    <PageShell>
      <div className="flex items-center justify-between">
        <Link href="/groups" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowRight />
          گروه‌ها
        </Link>
        <Link href={`/g/${id}/report`} className={buttonVariants({ variant: "outline", size: "sm" })}>
          <BarChart3 />
          گزارش گروه
        </Link>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold">{group.name}</h1>
              {isOwner ? (
                <Badge variant="secondary">
                  <Crown />
                  سازنده
                </Badge>
              ) : (
                <Badge variant="outline">عضو</Badge>
              )}
            </div>
            <span className="text-xs text-muted-foreground">
              {fa(members.length)} عضو · ساخته‌شده در {formatDateFa(group.created_at)}
            </span>
          </div>
          <div className="flex flex-col gap-1 rounded-none border p-3">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Ticket className="size-3.5" />
              کد دعوت (برای دوستانت)
            </span>
            <code dir="ltr" className="w-fit text-lg font-bold tracking-widest">
              {group.invite_code}
            </code>
          </div>
        </CardContent>
      </Card>

      <GroupAdmin
        groupId={id}
        isOwner={isOwner}
        currentUserId={user.id}
        tasks={taskViews}
        members={members.map((m) => ({ id: m.id, username: m.username, isOwner: m.is_owner }))}
      />
    </PageShell>
  )
}
