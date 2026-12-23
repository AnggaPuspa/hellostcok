export const amortizationCategories = ['Kendaraan', 'Peralatan', 'Renovasi', 'Software', 'Lainnya'] as const

export type AmortizationStatus = 'aktif' | 'selesai' | 'dihentikan'

/*
 * API contract (assumed from the Amortisasi issue; backend spec is BE issue #155).
 * If the backend differs, change only these types and `amortization.api.ts`:
 * the pages read the camelCase models below, never the raw API shapes.
 * All timestamps are epoch ms and all money is whole rupiah.
 */
export type ApiAmortization = {
  id: string
  name: string
  category: string
  acquired_at: number
  cost: number
  residual_value: number
  life_months: number
  method: 'straight_line'
  note: string | null
  status: AmortizationStatus
  monthly_amount: number
  accumulated: number
  book_value: number
  stopped_at: number | null
  stop_reason: string | null
}

export type ApiScheduleRow = {
  /** Month as YYYY-MM. */
  period: string
  expense: number
  accumulated: number
  book_value: number
  status: string
}

export type ApiAmortizationSummary = {
  total_cost: number
  month_expense: number
  accumulated: number
  book_value: number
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
