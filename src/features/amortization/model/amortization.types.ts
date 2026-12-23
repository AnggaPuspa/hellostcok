export const amortizationCategories = ['Kendaraan', 'Peralatan', 'Renovasi', 'Software', 'Lainnya'] as const

export type AmortizationStatus = 'aktif' | 'selesai' | 'dihentikan'

/*
 * API contract: backend BE issue #155, kontrak live 1.28.0.
 * If the backend differs, change only these types and `amortization.api.ts`:
 * the pages read the camelCase models below, never the raw API shapes.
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
  note: string | null
  status: AmortizationStatus
  monthly_amount: number
  accumulated_amount: number
  book_value: number
  stopped_at: number | null
  stop_reason: string | null
}

export type ApiScheduleRow = {
  /** Month as YYYY-MM. */
  period: string
  amount: number
  accumulated: number
  book_value: number
  status: string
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
