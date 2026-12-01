import { api } from '@/shared/api/client.ts'
import { loadProductMap } from '@/features/stock/api/stock.api.ts'
import { toDashboardView } from '@/shared/api/mappers.ts'
import type { DashboardView } from '../model/dashboard.types.ts'

type DashboardSummary = {
  cards: { stock_total: number; inbound_qty: number; outbound_qty: number; adjust_qty: number }
  recent_transactions: import('@/shared/api/mappers.ts').ApiTransaction[]
  units_on_hold: number
}

export async function getDashboard() {
  const [result, products] = await Promise.all([
    api<{ data: DashboardSummary }>('/dashboard/summary'),
    loadProductMap(),
  ])
  return toDashboardView(result.data, products) satisfies DashboardView
}