export type DashboardMetric = {
  label: string
  value: string
  tone: 'up' | 'down'
  note: string
  detail: string
}

export type DashboardBar = {
  label: string
  /** Full date shown in the chart tooltip. */
  title?: string
  value: number
  second?: number
}

export type DashboardHistoryItem = {
  title: string
  delta: string
  tone: 'up' | 'down'
  time: string
  amount: string
  href?: string
}

export type DashboardRankRow = {
  name: string
  sku: string
  qty: number
}

export type DashboardCards = {
  stock_total: number
  inbound_qty: number
  outbound_qty: number
  adjust_qty: number
}

export type DashboardWindow = { start_ms: number; end_ms: number }

export type DashboardSeriesPoint = { date?: string; start_ms: number; inbound_qty: number; outbound_qty: number }

export type DashboardSource = {
  window: DashboardWindow
  periodLabel: string
  compareLabel: string
  cards: DashboardCards
  previous: DashboardCards | null
  series: DashboardSeriesPoint[]
  top: DashboardRankRow[]
  low: DashboardRankRow[]
  recent: import('@/shared/api/mappers.ts').ApiTransaction[]
  unitsOnHold: number
}

export type DashboardPanelRows = {
  title: string
  meta: string
  rows: DashboardRankRow[]
  empty: string
}

export type DashboardView = {
  section: string
  greetedAt: string
  summary: {
    title: string
    meta: string
    chip: string
    metrics: DashboardMetric[]
  }
  performance: {
    title: string
    range: string
    average: number
    averageLabel: string
    score: string
    scoreLabel: string
    bars: DashboardBar[]
    legend: string[]
  }
  isEmpty: boolean
  lowStock: DashboardPanelRows
  topProducts: DashboardPanelRows
  history: {
    title: string
    meta: string
    items: DashboardHistoryItem[]
  }
}
