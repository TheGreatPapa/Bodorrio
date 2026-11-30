const LOCALE = 'es-ES'

export function formatMoney(cents: number, currency = 'EUR'): string {
  return new Intl.NumberFormat(LOCALE, { style: 'currency', currency }).format(cents / 100)
}

/**
 * Parses what a person types ("1.234,56", "1234.5", "1234") into integer
 * cents. Returns null when it is not a valid non-negative amount.
 */
export function parseMoneyToCents(input: string): number | null {
  let s = input.trim().replace(/\s|€/g, '')
  if (!s) return null
  if (s.includes(',')) {
    // Spanish format: dots are thousands separators, comma is decimal.
    s = s.replace(/\./g, '').replace(',', '.')
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    // "1.234" or "12.345.678" without decimals: dots are thousands.
    s = s.replace(/\./g, '')
  }
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null
  const [whole, frac = ''] = s.split('.')
  return Number(whole) * 100 + Number(frac.padEnd(2, '0'))
}

/** For date-only columns ("2028-09-16"): avoids the UTC shift of new Date(). */
export function formatDate(isoDate: string | null): string {
  if (!isoDate) return '—'
  const [y, m, d] = isoDate.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' })
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return 'Fecha por confirmar'
  return new Date(iso).toLocaleString(LOCALE, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Value for <input type="datetime-local"> from a timestamptz, in local time. */
export function toDateTimeLocal(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** timestamptz from an <input type="datetime-local"> value (browser time zone). */
export function fromDateTimeLocal(value: string): string | null {
  return value ? new Date(value).toISOString() : null
}

export function daysUntil(isoDate: string | null): number | null {
  if (!isoDate) return null
  const [y, m, d] = isoDate.split('-').map(Number)
  const target = new Date(y, m - 1, d)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - today.getTime()) / 86_400_000)
}
