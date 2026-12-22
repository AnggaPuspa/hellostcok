import { api } from '@/shared/api/client.ts'
import { fetchAllPages } from '@/shared/api/pagination.ts'
import { LOW_STOCK_THRESHOLD, toDashboardView, type ApiProduct, type ApiTransaction } from '@/shared/api/mappers.ts'
import {
  periodDays,
  periodOptions,
  periodToMs,
  previousPeriodMs,
  startOfLocalDay,
  type PeriodRange,
} from '@/shared/api/time-range.ts'
import type {
  DashboardCards,
  DashboardRankRow,
  DashboardSeriesPoint,
  DashboardSource,
  DashboardView,
  DashboardWindow,
} from '../model/dashboard.types.ts'

const LOW_STOCK_ROWS = 5

type RankRow = { product_id: string; name: string; sku: string }

/** Fields marked optional only exist once the backend dashboard extension is deployed. */
type DashboardSummary = {
  cards: DashboardCards
  recent_transactions: ApiTransaction[]
  units_on_hold: number
  period?: { start_ms: number; end_ms: number }
  previous_cards?: DashboardCards
  series?: DashboardSeriesPoint[]
  top_products?: Array<RankRow & { outbound_qty: number }>
  low_stock?: Array<RankRow & { stock_qty: number }>
}

export type DashboardQuery = {
  range: PeriodRange
  from?: string
  to?: string
}

const emptyCards = (stock_total: number): DashboardCards => ({ stock_total, inbound_qty: 0, outbound_qty: 0, adjust_qty: 0 })

function sumCards(transactions: ApiTransaction[], window: DashboardWindow, stockTotal: number): DashboardCards {
  const cards = emptyCards(stockTotal)
  for (const tx of transactions) {
    if (tx.created_at < window.start_ms || tx.created_at >= window.end_ms) continue
    if (tx.type === 'IN') cards.inbound_qty += tx.qty
    else if (tx.type === 'OUT') cards.outbound_qty += tx.qty
    else if (tx.type === 'ADJUST') cards.adjust_qty += tx.qty
  }
  return cards
}

function buildSeries(transactions: ApiTransaction[], window: DashboardWindow): DashboardSeriesPoint[] {
  const days = new Map(periodDays(window).map((day) => [day, { start_ms: day, inbound_qty: 0, outbound_qty: 0 }]))
  for (const tx of transactions) {
    const point = days.get(startOfLocalDay(tx.created_at))
    if (!point) continue
    if (tx.type === 'IN') point.inbound_qty += tx.qty
    else if (tx.type === 'OUT') point.outbound_qty += tx.qty
  }
  return [...days.values()]
}

function topProducts(transactions: ApiTransaction[], window: DashboardWindow, products: Map<string, ApiProduct>): DashboardRankRow[] {
  const totals = new Map<string, number>()
  for (const tx of transactions) {
    if (tx.type !== 'OUT' || tx.created_at < window.start_ms || tx.created_at >= window.end_ms) continue
    totals.set(tx.product_id, (totals.get(tx.product_id) ?? 0) + tx.qty)
  }
  return [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, qty]) => ({ name: products.get(id)?.name ?? '-', sku: products.get(id)?.sku ?? '-', qty }))
}

function lowStock(products: ApiProduct[]): DashboardRankRow[] {
  return products
    .filter((item) => item.stock_qty <= LOW_STOCK_THRESHOLD)
    .sort((a, b) => a.stock_qty - b.stock_qty)
    .slice(0, LOW_STOCK_ROWS)
    .map((item) => ({ name: item.name, sku: item.sku, qty: item.stock_qty }))
}

export async function getDashboard(query: DashboardQuery, canOpen: (path: string) => boolean): Promise<DashboardView> {
  const window = periodToMs(query.range, query.from, query.to)
  const previousWindow = previousPeriodMs(window)
  const option = periodOptions.find((item) => item.id === query.range) ?? periodOptions[0]
  const periodLabel = query.range === 'custom' ? `${query.from} – ${query.to}` : option.label

  const params = new URLSearchParams({ start_ms: String(window.start_ms), end_ms: String(window.end_ms) })
  const result = await api<{ data: DashboardSummary }>(`/dashboard/summary?${params.toString()}`)
  const summary = result.data
  // The deployed API ignores start_ms/end_ms until the extension ships. `period` is the marker that it honored them.
  const serverAware = Boolean(summary.period && summary.series && summary.previous_cards && summary.top_products && summary.low_stock)

  let products: ApiProduct[] = []
  let transactions: ApiTransaction[] = []
  if (serverAware) {
    // Only the products shown in recent activity are needed for names.
    const ids = [...new Set(summary.recent_transactions.slice(0, 8).map((tx) => tx.product_id))]
    const found = await Promise.all(
      ids.map((id) => api<{ data: ApiProduct }>(`/products/${id}`).then((res) => res.data, () => null)),
    )
    products = found.filter((item): item is ApiProduct => item !== null)
  } else {
    ;[products, transactions] = await Promise.all([
      fetchAllPages<ApiProduct>('/products'),
      fetchAllPages<ApiTransaction>('/inventory/transactions', {
        start_ms: String(previousWindow.start_ms),
        end_ms: String(window.end_ms),
      }),
    ])
  }
  const productMap = new Map(products.map((item) => [item.id, item]))

  const source: DashboardSource = {
    window,
    periodLabel,
    compareLabel: option.compare,
    cards: serverAware ? summary.cards : sumCards(transactions, window, summary.cards.stock_total),
    previous: serverAware ? (summary.previous_cards ?? null) : sumCards(transactions, previousWindow, summary.cards.stock_total),
    series: serverAware ? (summary.series ?? []) : buildSeries(transactions, window),
    top: serverAware && summary.top_products
      ? summary.top_products.map((row) => ({ name: row.name, sku: row.sku, qty: row.outbound_qty }))
      : topProducts(transactions, window, productMap),
    low: serverAware && summary.low_stock
      ? summary.low_stock.slice(0, LOW_STOCK_ROWS).map((row) => ({ name: row.name, sku: row.sku, qty: row.stock_qty }))
      : lowStock(products),
    recent: summary.recent_transactions,
    unitsOnHold: summary.units_on_hold,
  }

  return toDashboardView(source, productMap, canOpen)
}
