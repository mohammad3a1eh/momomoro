import type { Metadata } from "next"

import { GroupsPanel, type GroupListItem } from "@/components/groups-panel"
import { PageShell } from "@/components/page-shell"
import { requireUser } from "@/lib/auth"
import { query } from "@/lib/db"

export const metadata: Metadata = { title: "گروه‌ها" }
export const dynamic = "force-dynamic"

export default async function GroupsPage() {
  const user = await requireUser()
  const rows = await query<{ id: number; name: string; is_owner: boolean; members: number }>(
    `SELECT g.id, g.name, (g.owner_id = $1::int) AS is_owner,
            (SELECT COUNT(*)::int FROM focus_group_members x WHERE x.group_id = g.id) AS members
       FROM focus_groups g
       JOIN focus_group_members m ON m.group_id = g.id AND m.user_id = $1::int
      ORDER BY g.created_at DESC`,
    [user.id]
  )
  const groups: GroupListItem[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    isOwner: r.is_owner,
    members: r.members,
  }))

  return (
    <PageShell>
      <GroupsPanel groups={groups} />
    </PageShell>
  )
}
