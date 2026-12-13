import type { Metadata } from "next"
import Link from "next/link"

import { LiveList } from "@/components/live-list"
import { PageShell } from "@/components/page-shell"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { getCurrentUser } from "@/lib/auth"
import { getLiveTimers, getUserCount } from "@/lib/stats"
import { fa } from "@/lib/format"
export const metadata: Metadata = { title: "فعال‌ها" }
export const dynamic = "force-dynamic"

export default async function LivePage() {
  const user = await getCurrentUser()
  const [{ items, serverNow }, userCount] = await Promise.all([
    getLiveTimers(user?.id ?? null),
    getUserCount(),
  ])
  return (
    <PageShell>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-bold">الان چه کسانی در حال تمرکزند؟</h1>
        <p className="text-sm text-muted-foreground">
          هر ۱۵ ثانیه خودکار به‌روز می‌شود.
        </p>
        <p className="text-sm text-muted-foreground">
          {fa(userCount)} نفر ثبت‌نام کرده‌اند · {fa(items.length)} نفر الان
          فعال
        </p>
      </div>

      <LiveList items={items} serverNow={serverNow} />

      {!user && (
        <Card>
          <CardHeader>
            <CardTitle>پومودورو چیست؟</CardTitle>
            <CardDescription>
              یک تایمر تمرکز بر پایه‌ی تکنیک پومودورو: کارت را به دورهای تمرکز کوتاه تقسیم می‌کنی و بین‌شان استراحت
              می‌گیری.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm leading-relaxed text-muted-foreground">
            <p>
              هر تمرکز را به یک تسک وصل می‌کنی و می‌توانی توضیح کوتاهی برای خودت بنویسی. گزارش روزانه، نمودار ۱۰۰
              روزه و مجموع زمان هر تسک در پروفایلت می‌آید و می‌توانی بازه‌ی دلخواهت را هم گزارش بگیری.
            </p>
            <p>
              می‌توانی گروه بسازی، با کد دعوت دوستانت را وارد کنی و تسک‌های مشترک داشته باشید. صفحه‌ی «فعال‌ها» نشان
              می‌دهد الان چه کسانی در حال تمرکزند.
            </p>
            <p>
              تسک‌های خصوصی، توضیح‌ها و گزارش شخصی‌ات فقط برای خودت دیده می‌شوند. برای شروع، ثبت‌نام کن یا وارد شو.
            </p>
          </CardContent>
        </Card>
      )}

      {!user && (
        <div className="flex gap-3">
          <Link href="/register" className={buttonVariants({ size: "lg" })}>
            ثبت‌نام
          </Link>
          <Link
            href="/login"
            className={buttonVariants({ size: "lg", variant: "outline" })}
          >
            ورود
          </Link>
        </div>
      )}
    </PageShell>
  )
}
