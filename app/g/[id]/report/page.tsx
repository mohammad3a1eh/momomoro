import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowRight } from "lucide-react"

import { PageShell } from "@/components/page-shell"
import { ReportFilters } from "@/components/report-filters"
import { StatCard } from "@/components/stat-card"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Item, ItemContent, ItemGroup, ItemTitle } from "@/components/ui/item"
import { requireUser } from "@/lib/auth"
import { query } from "@/lib/db"
import { fa, formatDuration } from "@/lib/format"
import { getGroupRole } from "@/lib/groups"
import { getGroupReport, resolveRange, type RangeParams } from "@/lib/report"

export const metadata: Metadata = { title: "گزارش گروه" }
export const dynamic = "force-dynamic"

type Props = {
  params: Promise<{ id: string }>
  searchParams: Promise<RangeParams>
}

/** گزارش گروه فقط برای اعضاست */
export default async function GroupReportPage({ params, searchParams }: Props) {
  const user = await requireUser()
  const { id: raw } = await params
  const id = Number(raw)
  if (!Number.isInteger(id) || id < 1) notFound()
  if (!(await getGroupRole(user.id, id))) notFound()

  const members = await query<{ id: number; username: string }>(
    `SELECT u.id, u.username
       FROM focus_group_members m JOIN users u ON u.id = m.user_id
      WHERE m.group_id = $1 ORDER BY u.username`,
    [id]
  )

  const sp = await searchParams
  const range = resolveRange(sp, user.timezone)
  const filterMember = members.find((m) => m.username === sp.user)
  const report = await getGroupReport(id, user.timezone, range, filterMember?.id)

  return (
    <PageShell>
      <div className="flex items-center justify-between">
        <Link href={`/g/${id}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowRight />
          برگشت به گروه
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>گزارش گروه</CardTitle>
          <CardDescription>بازه‌ی تاریخ شمسی و کاربر را انتخاب کن.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <ReportFilters
            basePath={`/g/${id}/report`}
            range={range}
            user={filterMember?.username}
            users={members.map((m) => ({ value: m.username, label: m.username }))}
          />

          <div className="grid grid-cols-2 gap-3">
            <StatCard label="مجموع تمرکز" value={formatDuration(report.totalSec)} />
            <StatCard label="تعداد نشست" value={`${fa(report.count)} نشست`} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>بر اساس تسک</CardTitle>
        </CardHeader>
        <CardContent>
          {report.tasks.length === 0 ? (
            <Empty className="border p-6">
              <EmptyHeader>
                <EmptyTitle>در این بازه تمرکزی ثبت نشده</EmptyTitle>
              </EmptyHeader>
            </Empty>
          ) : (
            <ItemGroup className="gap-2">
              {report.tasks.map((t) => (
                <Item key={t.key} variant="outline" size="sm">
                  <ItemContent>
                    <ItemTitle className="text-sm">{t.title}</ItemTitle>
                    <span className="text-xs text-muted-foreground">{fa(t.count)} نشست</span>
                  </ItemContent>
                  <Badge variant="destructive">{formatDuration(t.seconds)}</Badge>
                </Item>
              ))}
            </ItemGroup>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>بر اساس عضو</CardTitle>
        </CardHeader>
        <CardContent>
          {report.members.length === 0 ? (
            <Empty className="border p-6">
              <EmptyHeader>
                <EmptyTitle>کسی در این بازه تمرکز نداشته</EmptyTitle>
              </EmptyHeader>
            </Empty>
          ) : (
            <ItemGroup className="gap-2">
              {report.members.map((m) => (
                <Item key={m.id} variant="outline" size="sm">
                  <ItemContent>
                    <ItemTitle dir="ltr" className="w-fit text-sm">
                      {m.username}
                    </ItemTitle>
                    <span className="text-xs text-muted-foreground">{fa(m.count)} نشست</span>
                  </ItemContent>
                  <Badge variant="destructive">{formatDuration(m.seconds)}</Badge>
                </Item>
              ))}
            </ItemGroup>
          )}
        </CardContent>
      </Card>
    </PageShell>
  )
}
