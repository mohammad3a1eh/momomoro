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
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Item, ItemContent, ItemGroup, ItemTitle } from "@/components/ui/item"
import { requireUser } from "@/lib/auth"
import { fa, formatDuration } from "@/lib/format"
import { getPersonalReport, resolveRange, type RangeParams } from "@/lib/report"
import { dayLabelFull } from "@/lib/time"

export const metadata: Metadata = { title: "گزارش" }
export const dynamic = "force-dynamic"

type Props = {
  params: Promise<{ username: string }>
  searchParams: Promise<RangeParams>
}

/** گزارش فقط برای صاحب حساب است */
export default async function ReportPage({ params, searchParams }: Props) {
  const user = await requireUser()
  const { username: raw } = await params
  if (decodeURIComponent(raw).toLowerCase() !== user.username) notFound()

  const range = resolveRange(await searchParams, user.timezone)
  const report = await getPersonalReport(user.id, user.timezone, range)

  return (
    <PageShell>
      <div className="flex items-center justify-between">
        <Link href={`/u/${user.username}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowRight />
          پروفایل
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>گزارش تمرکز</CardTitle>
          <CardDescription>
            فقط تو این گزارش را می‌بینی؛ توضیح‌های نشست‌ها هم اینجا نمایش داده می‌شوند.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <ReportFilters basePath={`/u/${user.username}/report`} range={range} />

          <div className="grid grid-cols-2 gap-3">
            <StatCard label="مجموع تمرکز" value={formatDuration(report.totalSec)} />
            <StatCard label="تعداد نشست" value={`${fa(report.count)} نشست`} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>تسک‌ها</CardTitle>
          <CardDescription>مجموع تمرکز هر تسک در این بازه.</CardDescription>
        </CardHeader>
        <CardContent>
          {report.tasks.length === 0 ? (
            <Empty className="border p-6">
              <EmptyHeader>
                <EmptyTitle>در این بازه تمرکزی ثبت نشده</EmptyTitle>
                <EmptyDescription>بازه‌ی دیگری را انتخاب کن.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ItemGroup className="gap-2">
              {report.tasks.map((t) => {
                const percent = report.totalSec > 0 ? Math.round((t.seconds / report.totalSec) * 100) : 0
                return (
                  <details key={t.key} className="group rounded-none border">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-3">
                      <div className="flex min-w-0 flex-col gap-1">
                        <span className="truncate text-sm font-medium">{t.title}</span>
                        <span className="text-xs text-muted-foreground">
                          {t.groupName ? `گروه «${t.groupName}» · ` : ""}
                          {fa(t.count)} نشست · {fa(percent)}٪
                        </span>
                      </div>
                      <Badge variant="destructive">{formatDuration(t.seconds)}</Badge>
                    </summary>
                    <div className="border-t p-3">
                      <ItemGroup className="gap-2">
                        {t.sessions.map((s) => (
                          <Item key={s.id} variant="outline" size="sm">
                            <ItemContent>
                              <ItemTitle className="text-xs">
                                {dayLabelFull(s.day)} · {fa(s.start)} تا {fa(s.end)}
                              </ItemTitle>
                              {s.note && (
                                <span className="whitespace-pre-wrap text-xs text-foreground/80">📝 {s.note}</span>
                              )}
                            </ItemContent>
                            <Badge variant="secondary">{formatDuration(s.seconds)}</Badge>
                          </Item>
                        ))}
                      </ItemGroup>
                    </div>
                  </details>
                )
              })}
            </ItemGroup>
          )}
        </CardContent>
      </Card>
    </PageShell>
  )
}
