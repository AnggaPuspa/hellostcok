export const amortizationCategories = [
  { id: 'kendaraan', label: 'Kendaraan' },
  { id: 'peralatan', label: 'Peralatan' },
  { id: 'renovasi', label: 'Renovasi' },
  { id: 'software', label: 'Software' },
  { id: 'lainnya', label: 'Lainnya' },
] as const

export type AmortizationStatus = 'aktif' | 'selesai' | 'dihentikan'

/*
 * Raw API shapes. They follow the Amortization schemas in docs/api/openapi.yaml of the
 * backend (contract 1.28.0). Pages read the camelCase models below, never these shapes.
 * All timestamps are epoch ms and all money is whole rupiah.
 */
export type ApiAmortization = {
  id: string
  name: string
  category: string
  acquisition_date: number
  cost: number
  residual_value: number
  useful_life_months: number
  method: 'garis_lurus'
  status: AmortizationStatus
  note: string | null
  stopped_at: number | null
  stop_reason: string | null
  monthly_amount: number
  accumulated_amount: number
  book_value: number
}

export type ApiScheduleRow = {
  index: number
  /** Month as YYYY-MM. */
  period: string
  period_start_ms: number
  amount: number
  accumulated: number
  book_value: number
  status: 'mendatang' | 'berjalan' | 'selesai'
}

export type ApiAmortizationSummary = {
  total_cost: number
  current_month_expense: number
  accumulated_amount: number
  book_value: number
  active_count: number
}

export type Amortization = {
  id: string
  name: string
  category: string
  acquiredAt: number
  cost: number
  residual: number
  lifeMonths: number
  note: string
  status: AmortizationStatus
  monthly: number
  accumulated: number
  bookValue: number
  stoppedAt: number | null
  stopReason: string
}

export type ScheduleRow = {
  period: string
  expense: number
  accumulated: number
  bookValue: number
  status: string
}

export type AmortizationDetail = Amortization & { schedule: ScheduleRow[] }

export type AmortizationSummary = {
  totalCost: number
  monthExpense: number
  accumulated: number
  bookValue: number
  activeCount: number
}

export type AmortizationInput = {
  name: string
  category: string
  acquiredAt: number
  cost: number
  residual: number
  lifeMonths: number
  note: string
}
