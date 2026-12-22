import type { ReportRange } from '@/features/report/model/report.types.ts'

export function reportRangeToMs(range: ReportRange, from?: string, to?: string) {
  const now = Date.now()

  if (range === 'custom' && from && to) {
    const start = new Date(`${from}T00:00:00`)
    const end = new Date(`${to}T23:59:59.999`)
    return { start_ms: start.getTime(), end_ms: end.getTime() }
  }

  if (range === '7d') {
    return { start_ms: now - 7 * 24 * 60 * 60 * 1000, end_ms: now }
  }

  if (range === '30d') {
    return { start_ms: now - 30 * 24 * 60 * 60 * 1000, end_ms: now }
  }

  const start = new Date()
  start.setHours(0, 0, 0, 0)
  return { start_ms: start.getTime(), end_ms: now }
}

export function formatPeriodLabel(range: ReportRange, from?: string, to?: string) {
  if (range === 'custom' && from && to) return `${from} – ${to}`
  if (range === '7d') return '7 hari terakhir'
  if (range === '30d') return '30 hari terakhir'
  return 'Hari ini'
}

export type PeriodRange = 'today' | '7d' | '30d' | 'month' | 'custom'

const DAY_MS = 24 * 60 * 60 * 1000

export function startOfLocalDay(ms: number) {
  const date = new Date(ms)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

function addLocalDays(ms: number, days: number) {
  const date = new Date(ms)
  date.setDate(date.getDate() + days)
  return date.getTime()
}

/** Whole local days. end_ms is exclusive, matching GET /inventory/transactions. */
export function periodToMs(range: PeriodRange, from?: string, to?: string, now = Date.now()) {
  const today = startOfLocalDay(now)

  if (range === 'custom' && from && to) {
    const start = startOfLocalDay(new Date(`${from}T00:00:00`).getTime())
    const end = addLocalDays(startOfLocalDay(new Date(`${to}T00:00:00`).getTime()), 1)
    if (Number.isFinite(start) && Number.isFinite(end) && end > start) return { start_ms: start, end_ms: end }
  }

  if (range === '7d') return { start_ms: addLocalDays(today, -6), end_ms: addLocalDays(today, 1) }
  if (range === '30d') return { start_ms: addLocalDays(today, -29), end_ms: addLocalDays(today, 1) }

  if (range === 'month') {
    const first = new Date(now)
    first.setDate(1)
    first.setHours(0, 0, 0, 0)
    return { start_ms: first.getTime(), end_ms: addLocalDays(today, 1) }
  }

  return { start_ms: today, end_ms: addLocalDays(today, 1) }
}

/** Equal-length window that ends right before the given one. */
export function previousPeriodMs(current: { start_ms: number; end_ms: number }) {
  const days = Math.max(1, Math.round((current.end_ms - current.start_ms) / DAY_MS))
  return { start_ms: addLocalDays(current.start_ms, -days), end_ms: current.start_ms }
}

export function periodDays(current: { start_ms: number; end_ms: number }) {
  const days: number[] = []
  for (let day = current.start_ms; day < current.end_ms; day = addLocalDays(day, 1)) days.push(day)
  return days
}

export const periodOptions: Array<{ id: PeriodRange; label: string; compare: string }> = [
  { id: 'today', label: 'Hari ini', compare: 'kemarin' },
  { id: '7d', label: '7 hari', compare: '7 hari lalu' },
  { id: '30d', label: '30 hari', compare: '30 hari lalu' },
  { id: 'month', label: 'Bulan ini', compare: 'periode lalu' },
  { id: 'custom', label: 'Kustom', compare: 'periode lalu' },
]

export function periodLabel(range: PeriodRange | 'all', from?: string, to?: string) {
  if (range === 'custom') return `${from} sampai ${to}`
  return periodOptions.find((item) => item.id === range)?.label ?? 'Semua'
}
