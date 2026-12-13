"use client"

import { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Plus, Trash2, UserMinus } from "lucide-react"

import {
  addGroupTaskAction,
  archiveGroupTaskAction,
  deleteGroupAction,
  leaveGroupAction,
  removeMemberAction,
} from "@/app/actions/groups"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item"
import { Spinner } from "@/components/ui/spinner"
import { fa, formatDuration } from "@/lib/format"

export type GroupTaskView = {
  id: number
  title: string
  createdBy: number | null
  totalSec: number
  count: number
  activeNames: string[]
}

type Props = {
  groupId: number
  isOwner: boolean
  currentUserId: number
  tasks: GroupTaskView[]
  members: { id: number; username: string; isOwner: boolean }[]
}

export function GroupAdmin({ groupId, isOwner, currentUserId, tasks, members }: Props) {
  const router = useRouter()
  const [title, setTitle] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  // وضعیت «در حال کار» زنده بماند
  useEffect(() => {
    const id = setInterval(() => router.refresh(), 15_000)
    return () => clearInterval(id)
  }, [router])

  function run(fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) {
    setError(null)
    startTransition(async () => {
      const r = await fn()
      if (!r.ok) setError(r.error ?? "خطا")
      else after?.()
      router.refresh()
    })
  }

  function addTask(e: React.FormEvent) {
    e.preventDefault()
    const value = title
    run(() => addGroupTaskAction(groupId, value), () => setTitle(""))
  }

  function confirmThen(message: string, fn: () => void) {
    if (window.confirm(message)) fn()
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>تسک‌های گروه</CardTitle>
          <CardDescription>
            برای هر تسک می‌بینی الان چه کسانی روی آن کار می‌کنند و در مجموع چقدر زمان گذاشته شده.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form onSubmit={addTask} className="flex items-end gap-3">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="اسم تسک جدید…"
              maxLength={80}
              aria-label="اسم تسک گروهی"
            />
            <Button type="submit" disabled={pending || title.trim().length === 0}>
              {pending ? <Spinner /> : <Plus />}
              افزودن
            </Button>
          </form>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {tasks.length === 0 ? (
            <Empty className="border p-6">
              <EmptyHeader>
                <EmptyTitle>هنوز تسکی نیست</EmptyTitle>
                <EmptyDescription>اولین تسک گروهی را اضافه کن.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ItemGroup className="gap-2">
              {tasks.map((t) => {
                const canArchive = isOwner || t.createdBy === currentUserId
                return (
                  <Item key={t.id} variant="outline" size="sm">
                    <ItemContent>
                      <ItemTitle className="text-sm">{t.title}</ItemTitle>
                      <ItemDescription className="text-xs">
                        {t.count > 0
                          ? `مجموع ${formatDuration(t.totalSec)} · ${fa(t.count)} نشست`
                          : "هنوز تمرکزی ثبت نشده"}
                      </ItemDescription>
                      {t.activeNames.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {t.activeNames.map((n) => (
                            <Badge key={n} variant="default" dir="ltr">
                              {n}
                            </Badge>
                          ))}
                          <span className="text-xs text-muted-foreground">الان روی این کار می‌کند</span>
                        </div>
                      )}
                    </ItemContent>
                    {canArchive && (
                      <ItemActions>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          disabled={pending}
                          aria-label="بایگانی تسک"
                          onClick={() =>
                            confirmThen("این تسک بایگانی شود؟ تاریخچه‌ی تمرکزها حفظ می‌شود.", () =>
                              run(() => archiveGroupTaskAction(t.id))
                            )
                          }
                        >
                          <Trash2 />
                        </Button>
                      </ItemActions>
                    )}
                  </Item>
                )
              })}
            </ItemGroup>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>اعضا</CardTitle>
        </CardHeader>
        <CardContent>
          <ItemGroup className="gap-2">
            {members.map((m) => (
              <Item key={m.id} variant="outline" size="sm">
                <ItemContent>
                  <ItemTitle dir="ltr" className="w-fit text-sm">
                    {m.username}
                  </ItemTitle>
                </ItemContent>
                <ItemActions className="gap-2">
                  {m.isOwner && <Badge variant="secondary">سازنده</Badge>}
                  {isOwner && !m.isOwner && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={pending}
                      aria-label="حذف از گروه"
                      onClick={() =>
                        confirmThen(`«${m.username}» از گروه حذف شود؟`, () =>
                          run(() => removeMemberAction(groupId, m.id))
                        )
                      }
                    >
                      <UserMinus />
                    </Button>
                  )}
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-3">
          {isOwner ? (
            <Button
              variant="destructive"
              size="lg"
              disabled={pending}
              onClick={() =>
                confirmThen(
                  "گروه حذف شود؟ اعضا و تسک‌های گروه پاک می‌شوند؛ اما تمرکزهای ثبت‌شده در پروفایل‌ها می‌مانند.",
                  () => run(() => deleteGroupAction(groupId), () => router.push("/groups"))
                )
              }
            >
              حذف گروه
            </Button>
          ) : (
            <Button
              variant="outline"
              size="lg"
              disabled={pending}
              onClick={() =>
                confirmThen("از این گروه خارج می‌شوی؟", () =>
                  run(() => leaveGroupAction(groupId), () => router.push("/groups"))
                )
              }
            >
              خروج از گروه
            </Button>
          )}
        </CardContent>
      </Card>
    </>
  )
}
