// تبدیل تاریخ شمسی ↔ میلادی (روز به‌صورت YYYY-MM-DD میلادی در کل برنامه)

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹"

const jalaliFmt = new Intl.DateTimeFormat("en-u-ca-persian-nu-latn", {
  timeZone: "UTC",
  year: "numeric",
  month: "numeric",
  day: "numeric",
})

/** ارقام فارسی و عربی را به لاتین تبدیل می‌کند */
export function toEnglishDigits(s: string): string {
  return s
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
}

function jalaliParts(day: string) {
  const parts = jalaliFmt.formatToParts(new Date(`${day}T12:00:00Z`))
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value)
  return { y: get("year"), m: get("month"), d: get("day") }
}

const pad = (n: number) => String(n).padStart(2, "0")

/** YYYY-MM-DD میلادی → YYYY/MM/DD شمسی */
export function dayToJalali(day: string): string {
  const { y, m, d } = jalaliParts(day)
  return `${y}/${pad(m)}/${pad(d)}`
}

/** YYYY/MM/DD شمسی → YYYY-MM-DD میلادی؛ اگر تاریخ نامعتبر باشد null */
export function jalaliToDay(input: string): string | null {
  const m = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(toEnglishDigits(input.trim()))
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null

  // تخمین از اول فروردین (حدوداً ۲۱ مارس) و جمع روزهای گذشته از سال؛ سپس نزدیک‌ترین روز مطابق را پیدا می‌کنیم
  const offset = mo <= 6 ? (mo - 1) * 31 + (d - 1) : 186 + (mo - 7) * 30 + (d - 1)
  const guess = Date.UTC(y + 621, 2, 21) + offset * 86_400_000
  for (let delta = -3; delta <= 3; delta++) {
    const iso = new Date(guess + delta * 86_400_000).toISOString().slice(0, 10)
    const p = jalaliParts(iso)
    if (p.y === y && p.m === mo && p.d === d) return iso
  }
  return null
}
