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