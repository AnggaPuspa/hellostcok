import { api, apiBlob } from '@/shared/api/client.ts'
import { idempotencyHeaders } from '@/shared/api/idempotency.ts'
import { fetchPage, type PageMeta } from '@/shared/api/pagination.ts'
import type {
  Amortization,
  AmortizationDetail,
  AmortizationInput,
  AmortizationSummary,
  ApiAmortization,
  ApiAmortizationSummary,
  ApiScheduleRow,
} from '../model/amortization.types.ts'

export type AmortizationQuery = { status?: string; category?: string; q?: string }

function toAmortization(item: ApiAmortization): Amortization {
  return {
    id: item.id,
    name: item.name,
    category: item.category.charAt(0).toUpperCase() + item.category.slice(1),
    acquiredAt: item.acquisition_date,
    cost: item.cost,
    residual: item.residual_value,
    lifeMonths: item.useful_life_months,
    note: item.note ?? '',
    status: item.status,
    monthly: item.monthly_amount,
    accumulated: item.accumulated_amount,
    bookValue: item.book_value,
    stoppedAt: item.stopped_at,
    stopReason: item.stop_reason ?? '',
  }
}

function toQuery(query: AmortizationQuery) {
  return { status: query.status || undefined, category: query.category?.trim().toLowerCase() || undefined, q: query.q?.trim() || undefined }
}

export async function listAmortizations(query: AmortizationQuery, page: number, perPage: number) {
  const result = await fetchPage<ApiAmortization>('/amortizations', toQuery(query), page, perPage)
  return { data: result.data.map(toAmortization), meta: result.meta satisfies PageMeta }
}

export async function getAmortizationSummary(): Promise<AmortizationSummary> {
  const result = await api<{ data: ApiAmortizationSummary }>('/amortizations/summary')
  const item = result.data
  return {
    totalCost: item.total_cost,
    monthExpense: item.current_month_expense,
    accumulated: item.accumulated_amount,
    bookValue: item.book_value,
  }
}

export async function getAmortization(id: string): Promise<AmortizationDetail> {
  const result = await api<{ data: ApiAmortization & { schedule?: ApiScheduleRow[] } }>(`/amortizations/${id}`)
  return {
    ...toAmortization(result.data),
    schedule: (result.data.schedule ?? []).map((row) => ({
      period: row.period,
      expense: row.amount,
      accumulated: row.accumulated,
      bookValue: row.book_value,
      status: row.status,
    })),
  }
}

export async function createAmortization(input: AmortizationInput) {
  const result = await api<{ data: ApiAmortization }>('/amortizations', {
    method: 'POST',
    headers: idempotencyHeaders(),
    body: JSON.stringify({
      name: input.name,
      category: input.category.toLowerCase(),
      acquisition_date: input.acquiredAt,
      cost: input.cost,
      residual_value: input.residual,
      useful_life_months: input.lifeMonths,
      method: 'garis_lurus',
      ...(input.note ? { note: input.note } : {}),
    }),
  })
  return toAmortization(result.data)
}

/** Once an asset is running only name, category and note may change. */
export async function updateAmortization(id: string, patch: Partial<AmortizationInput>) {
  const body: Record<string, unknown> = {}
  if (patch.name !== undefined) body.name = patch.name
  if (patch.category !== undefined) body.category = patch.category.toLowerCase()
  if (patch.note !== undefined) body.note = patch.note
  if (patch.acquiredAt !== undefined) body.acquisition_date = patch.acquiredAt
  if (patch.cost !== undefined) body.cost = patch.cost
  if (patch.residual !== undefined) body.residual_value = patch.residual
  if (patch.lifeMonths !== undefined) body.useful_life_months = patch.lifeMonths
  const result = await api<{ data: ApiAmortization }>(`/amortizations/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
  return toAmortization(result.data)
}

export async function stopAmortization(id: string, stoppedAt: number, reason: string) {
  const result = await api<{ data: ApiAmortization }>(`/amortizations/${id}/stop`, {
    method: 'POST',
    headers: idempotencyHeaders(),
    body: JSON.stringify({ stopped_at: stoppedAt, reason }),
  })
  return toAmortization(result.data)
}

export async function deleteAmortization(id: string) {
  await api(`/amortizations/${id}`, { method: 'DELETE' })
}

export function exportAmortizations(query: AmortizationQuery) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(toQuery(query))) {
    if (value) params.set(key, value)
  }
  const suffix = params.toString()
  return apiBlob(`/amortizations/export.csv${suffix ? `?${suffix}` : ''}`)
}
