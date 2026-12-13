"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { Crown, KeyRound, Plus } from "lucide-react"

import { createGroupAction, joinGroupAction } from "@/app/actions/groups"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { Item, ItemActions, ItemContent, ItemGroup, ItemTitle } from "@/components/ui/item"
import { Spinner } from "@/components/ui/spinner"
import { fa } from "@/lib/format"

export type GroupListItem = { id: number; name: string; isOwner: boolean; members: number }

export function GroupsPanel({ groups }: { groups: GroupListItem[] }) {
  const router = useRouter()
  const [name, setName] = useState("")
  const [code, setCode] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function create(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const r = await createGroupAction(name)
      if (!r.ok) setError(r.error ?? "خطا در ساخت گروه")
      else if (r.id) router.push(`/g/${r.id}`)
    })
  }

  function join(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const r = await joinGroupAction(code)
      if (!r.ok) setError(r.error ?? "خطا در پیوستن به گروه")
      else if (r.id) router.push(`/g/${r.id}`)
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>گروه‌های من</CardTitle>
          <CardDescription>
            گروه‌ها خصوصی‌اند و فقط اعضا آن‌ها را می‌بینند. برای پیوستن، کد دعوت را از سازنده‌ی گروه بگیر.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {groups.length === 0 ? (
            <Empty className="border p-6">
              <EmptyHeader>
                <EmptyTitle>هنوز عضو گروهی نیستی</EmptyTitle>
                <EmptyDescription>گروه بساز یا با کد دعوت به یک گروه بپیوند.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ItemGroup className="gap-2">
              {groups.map((g) => (
                <Link key={g.id} href={`/g/${g.id}`} className="block">
                  <Item variant="outline" size="sm">
                    <ItemContent>
                      <ItemTitle className="text-sm">{g.name}</ItemTitle>
                      <span className="text-xs text-muted-foreground">{fa(g.members)} عضو</span>
                    </ItemContent>
                    <ItemActions>
                      {g.isOwner && (
                        <Badge variant="secondary">
                          <Crown />
                          سازنده
                        </Badge>
                      )}
                    </ItemActions>
                  </Item>
                </Link>
              ))}
            </ItemGroup>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>ساختن گروه</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={create} className="flex items-end gap-3">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="اسم گروه…"
              maxLength={40}
              aria-label="اسم گروه"
            />
            <Button type="submit" disabled={pending || name.trim().length === 0}>
              {pending ? <Spinner /> : <Plus />}
              ساختن
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>پیوستن با کد دعوت</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={join} className="flex items-end gap-3">
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="کد دعوت"
              maxLength={10}
              dir="ltr"
              className="text-left uppercase"
              aria-label="کد دعوت"
            />
            <Button type="submit" variant="secondary" disabled={pending || code.trim().length === 0}>
              {pending ? <Spinner /> : <KeyRound />}
              پیوستن
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
