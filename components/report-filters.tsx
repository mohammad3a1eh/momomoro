import Link from "next/link"

import { Button, buttonVariants } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { dayToJalali } from "@/lib/jalali"
import type { Range } from "@/lib/report"

type Props = {
  basePath: string
  range: Range
  users?: { value: string; label: string }[]
  user?: string
}

const PRESETS: { preset: Range["preset"]; label: string; value: string }[] = [
  { preset: "today", label: "امروز", value: "today" },
  { preset: "7", label: "۷ روز اخیر", value: "7" },
  { preset: "30", label: "۳۰ روز اخیر", value: "30" },
]

/** فیلتر بازه: میانبرها با لینک، و انتخاب دستی تاریخ شروع و پایان با فرم GET */
export function ReportFilters({ basePath, range, users, user }: Props) {
  const presetHref = (value: string) => {
    const q = new URLSearchParams({ range: value })
    if (user) q.set("user", user)
    return `${basePath}?${q.toString()}`
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <Link
            key={p.preset}
            href={presetHref(p.value)}
            className={buttonVariants({ variant: range.preset === p.preset ? "default" : "outline", size: "sm" })}
          >
            {p.label}
          </Link>
        ))}
      </div>

      <form method="get" action={basePath} className="flex flex-col gap-3">
        <input type="hidden" name="range" value="custom" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="from">از تاریخ (شمسی)</FieldLabel>
            <Input
              id="from"
              name="from"
              defaultValue={dayToJalali(range.from)}
              placeholder="۱۴۰۵/۰۹/۲۲"
              inputMode="numeric"
              dir="ltr"
              className="text-left"
              pattern="[0-9۰-۹]{4}/[0-9۰-۹]{1,2}/[0-9۰-۹]{1,2}"
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="to">تا تاریخ (شمسی)</FieldLabel>
            <Input
              id="to"
              name="to"
              defaultValue={dayToJalali(range.to)}
              placeholder="۱۴۰۵/۰۹/۲۸"
              inputMode="numeric"
              dir="ltr"
              className="text-left"
              pattern="[0-9۰-۹]{4}/[0-9۰-۹]{1,2}/[0-9۰-۹]{1,2}"
              required
            />
          </Field>
        </div>
        {users && (
          <Field>
            <FieldLabel htmlFor="user">کاربر</FieldLabel>
            <NativeSelect id="user" name="user" defaultValue={user ?? ""} className="w-full">
              <NativeSelectOption value="">همه‌ی اعضا</NativeSelectOption>
              {users.map((u) => (
                <NativeSelectOption key={u.value} value={u.value}>
                  {u.label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
        )}
        <Button type="submit" variant="secondary" className="w-full sm:w-fit">
          اعمال بازه
        </Button>
      </form>
    </div>
  )
}
