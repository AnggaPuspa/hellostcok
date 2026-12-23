import type { Session, Role } from '@/features/auth/model/session.ts'
import type { DashboardSource, DashboardView } from '@/features/dashboard/model/dashboard.types.ts'
import type { Damage } from '@/features/damage/model/damage.types.ts'
import type { Opname } from '@/features/opname/model/opname.types.ts'
import type { Receipt } from '@/features/receipt/model/receipt.types.ts'
import type { ReportDetail, ReportList, ReportRow, ReportTransaction } from '@/features/report/model/report.types.ts'
import type { StockHistory, StockItem } from '@/features/stock/model/stock.types.ts'
import { formatNumber } from '@/shared/lib/format.ts'
import { formatPeriodLabel } from '@/shared/api/time-range.ts'

export const LOW_STOCK_THRESHOLD = 5

export type ApiProduct = {
  id: string
  sku: string
  name: string
  category: string | null
  location: string | null
  stock_qty: number
  image_file_id: string | null
  image_url: string | null
  updated_at?: number
}

export type ApiTransaction = {
  id: string
  code: string
  product_id: string
  type: 'IN' | 'OUT' | 'ADJUST' | 'DAMAGE'
  qty: number
  stock_before: number
  stock_after: number
  partner: string | null
  qc_file_id: string | null
  notes: string | null
  created_at: number
}

export type ApiTransactionDetail = ApiTransaction & {
  product: { id: string; sku: string; name: string; location: string | null; stock_qty: number }
  processed_by_name: string | null
  qc_photo_url: string | null
}

export type ApiDamageRecord = {
  id: string
  code: string
  product_id: string
  qty: number
  disposition: 'tahan' | 'retur' | 'musnah'
  note: string
  qc_file_id: string
  created_at: number
}

export type AuthTokenPayload = {
  token: string
  token_type: 'Bearer'
  expires_at: number
  user: {
    id: string
    name: string
    email: string
    role: Role
    is_active: boolean
  }
}

function msToIso(ms: number) {
  const date = new Date(ms)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString()
}

function formatTimestamp(ms: number) {
  if (!Number.isFinite(ms)) return '-'
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms))
}

export function sessionFromAuth(payload: AuthTokenPayload): Session {
  return {
    name: payload.user.name,
    email: payload.user.email,
    role: payload.user.role,
  }
}

export function toStockItem(product: ApiProduct): StockItem {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    category: product.category ?? '',
    location: product.location ?? '',
    quantity: product.stock_qty,
    price: 0,
    unit: 'pcs',
    photoName: product.image_file_id,
    photoUploadedAt: product.updated_at ? msToIso(product.updated_at) : null,
    photoData: product.image_url,
  }
}

export function toStockHistory(tx: ApiTransaction, _sku: string): StockHistory {
  const change =
    tx.type === 'OUT' || tx.type === 'DAMAGE'
      ? `−${tx.qty}`
      : tx.type === 'ADJUST'
        ? `${tx.qty >= 0 ? '+' : ''}${tx.qty}`
        : `+${tx.qty}`
  return {
    code: tx.code,
    at: formatTimestamp(tx.created_at),
    change,
    condition: tx.notes ?? tx.type,
  }
}

export function toReceipt(tx: ApiTransaction, product?: ApiProduct): Receipt {
  return {
    id: tx.id,
    code: tx.code,
    name: product?.name ?? '-',
    sku: product?.sku ?? '-',
    quantity: tx.qty,
    unit: 'pcs',
    condition: tx.notes?.includes('rusak') ? 'Rusak' : 'Baik',
    photoName: tx.qc_file_id,
    at: formatTimestamp(tx.created_at),
  }
}

export function toOpname(tx: ApiTransaction, product?: ApiProduct): Opname {
  const change = tx.stock_after - tx.stock_before
  return {
    id: tx.id,
    code: tx.code,
    name: product?.name ?? '-',
    sku: product?.sku ?? '-',
    location: product?.location ?? '',
    before: tx.stock_before,
    after: tx.stock_after,
    change,
    unit: 'pcs',
    reason: tx.notes ?? '-',
    at: formatTimestamp(tx.created_at),
  }
}

const dispositionLabel: Record<ApiDamageRecord['disposition'], string> = {
  tahan: 'Tahan',
  retur: 'Retur',
  musnah: 'Musnah',
}

export function toDamage(record: ApiDamageRecord, product?: ApiProduct): Damage {
  return {
    id: record.id,
    code: record.code,
    name: product?.name ?? '-',
    sku: product?.sku ?? '-',
    quantity: record.qty,
    unit: 'pcs',
    disposition: dispositionLabel[record.disposition],
    dispositionLabel: dispositionLabel[record.disposition],
    note: record.note,
    photoName: record.qc_file_id,
    at: formatTimestamp(record.created_at),
  }
}

export function dispositionToApi(value: string): ApiDamageRecord['disposition'] {
  const map: Record<string, ApiDamageRecord['disposition']> = {
    Tahan: 'tahan',
    Retur: 'retur',
    Musnah: 'musnah',
    tahan: 'tahan',
    retur: 'retur',
    musnah: 'musnah',
  }
  return map[value] ?? 'tahan'
}

export function conditionToApi(value: string) {
  return value.toLowerCase() === 'rusak' ? 'rusak' : 'baik'
}

function deltaNote(current: number, previous: number | undefined, compareLabel: string) {
  if (previous === undefined) return { note: 'Belum ada pembanding', tone: 'up' as const }
  if (previous === 0) {
    return current === 0
      ? { note: `Sama dengan ${compareLabel}`, tone: 'up' as const }
      : { note: `Baru, ${compareLabel} kosong`, tone: 'up' as const }
  }
  const percent = Math.round(((current - previous) / previous) * 100)
  if (percent === 0) return { note: `Sama dengan ${compareLabel}`, tone: 'up' as const }
  return {
    note: `${percent > 0 ? '+' : '−'}${Math.abs(percent)}% vs ${compareLabel}`,
    tone: percent > 0 ? ('up' as const) : ('down' as const),
  }
}

function transactionHref(tx: ApiTransaction) {
  if (tx.type === 'IN') return `/penerimaan/${tx.id}`
  if (tx.type === 'OUT') return `/penjualan/${tx.id}`
  if (tx.type === 'ADJUST') return `/opname/${tx.id}`
  return undefined
}

function dayTitle(point: { date?: string; start_ms: number }) {
  // Full date for chart tooltips, e.g. "Sabtu, 6 Des 2026".
  const match = point.date?.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }
  if (match) {
    const day = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
    return new Intl.DateTimeFormat('id-ID', { ...options, timeZone: 'UTC' }).format(day)
  }
  if (!Number.isFinite(point.start_ms)) return '-'
  return new Intl.DateTimeFormat('id-ID', options).format(new Date(point.start_ms))
}

function dayLabel(point: { date?: string; start_ms: number }) {
  // The server buckets by store-local day and sends that day as YYYY-MM-DD, so prefer it over browser time.
  const match = point.date?.match(/^\d{4}-(\d{2})-(\d{2})$/)
  if (match) return `${match[2]}/${match[1]}`
  const ms = point.start_ms
  if (!Number.isFinite(ms)) return '-'
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: '2-digit' }).format(new Date(ms))
}

export function toDashboardView(
  source: DashboardSource,
  productMap: Map<string, ApiProduct>,
  canOpen: (path: string) => boolean = () => false,
): DashboardView {
  const greetedAt = formatTimestamp(Date.now())
  const { cards, previous, compareLabel, periodLabel } = source
  const totalQty = cards.inbound_qty + cards.outbound_qty
  const days = Math.max(1, source.series.length)
  const rankMeta = (count: number) => (count === 0 ? periodLabel : `${count} produk · ${periodLabel}`)

  return {
    section: 'Dashboard',
    greetedAt,
    summary: {
      title: `Ringkasan ${periodLabel.toLowerCase()}`,
      meta: 'Data dari Hello Stock API',
      chip: periodLabel,
      metrics: [
        {
          label: 'Total stok',
          value: formatNumber(cards.stock_total),
          tone: 'up',
          note: 'Unit tercatat',
          detail: `${formatNumber(source.unitsOnHold)} unit ditahan (rusak)`,
        },
        {
          label: 'Penerimaan',
          value: formatNumber(cards.inbound_qty),
          ...deltaNote(cards.inbound_qty, previous?.inbound_qty, compareLabel),
          detail: 'Qty masuk (IN)',
        },
        {
          label: 'Penjualan',
          value: formatNumber(cards.outbound_qty),
          ...deltaNote(cards.outbound_qty, previous?.outbound_qty, compareLabel),
          detail: 'Qty keluar (OUT)',
        },
        {
          label: 'Koreksi',
          value: formatNumber(cards.adjust_qty),
          ...deltaNote(cards.adjust_qty, previous?.adjust_qty, compareLabel),
          detail: 'Qty koreksi opname (ADJ)',
        },
      ],
    },
    performance: {
      title: 'Pergerakan stok harian',
      range: periodLabel,
      average: Math.round(totalQty / days),
      averageLabel: `Rata-rata ${formatNumber(Math.round(totalQty / days))} per hari`,
      score: formatNumber(totalQty),
      scoreLabel: 'Qty masuk + keluar',
      legend: ['Masuk (IN)', 'Keluar (OUT)'],
      bars: source.series.map((point) => ({
        label: dayLabel(point),
        title: dayTitle(point),
        value: point.inbound_qty,
        second: point.outbound_qty,
      })),
    },
    isEmpty: totalQty === 0 && cards.adjust_qty === 0,
    history: {
      title: 'Aktivitas terbaru',
      meta: greetedAt,
      items: source.recent.slice(0, 8).map((tx) => {
        const product = productMap.get(tx.product_id)
        const href = transactionHref(tx)
        return {
          title: product?.name ?? tx.code,
          delta: tx.type === 'OUT' || tx.type === 'DAMAGE' ? `−${tx.qty}` : `+${tx.qty}`,
          tone: tx.type === 'OUT' || tx.type === 'DAMAGE' ? 'down' : 'up',
          time: formatTimestamp(tx.created_at),
          amount: product?.sku ?? tx.type,
          href: href && canOpen(href) ? href : undefined,
        }
      }),
    },
    lowStock: {
      title: 'Stok menipis',
      meta: `Stok ${LOW_STOCK_THRESHOLD} unit atau kurang`,
      rows: source.low,
      empty: 'Semua produk stoknya aman.',
    },
    topProducts: {
      title: 'Produk terlaris',
      meta: rankMeta(source.top.length),
      rows: source.top,
      empty: `Belum ada penjualan ${periodLabel.toLowerCase()}.`,
    },
  }
}

export function toReportRow(row: {
  sku: string
  name: string
  stock_start: number
  in_qty: number
  out_qty: number
  adjust_qty: number
  damage_qty: number
  stock_end: number
}): ReportRow {
  return {
    sku: row.sku,
    name: row.name,
    unit: 'pcs',
    opening: row.stock_start,
    incoming: row.in_qty,
    outgoing: row.out_qty,
    adjust: row.adjust_qty,
    damage: row.damage_qty,
    closing: row.stock_end,
  }
}

export function toReportList(
  data: {
    rows: Array<Parameters<typeof toReportRow>[0]>
    damage_summary: { tahan: number; retur: number; musnah: number }
  },
  range: import('@/features/report/model/report.types.ts').ReportRange,
  from?: string,
  to?: string,
): ReportList {
  const periodLabel = formatPeriodLabel(range, from, to)
  const d = data.damage_summary
  return {
    range,
    periodLabel,
    summary: `Rusak: Tahan ${d.tahan} · Retur ${d.retur} · Musnah ${d.musnah}`,
    data: data.rows.map(toReportRow),
  }
}

export function toReportTransaction(tx: ApiTransaction): ReportTransaction {
  const mark = tx.type === 'OUT' ? 'OUT' : tx.type === 'IN' ? 'IN' : tx.type === 'ADJUST' ? 'ADJ' : 'DMG'
  return {
    id: tx.id,
    code: tx.code,
    at: formatTimestamp(tx.created_at),
    mark,
    after: String(tx.stock_after),
    photoName: tx.qc_file_id,
    photoStatus: tx.qc_file_id ? 'ready' : 'missing',
    type: tx.type,
  }
}

export function toReportDetail(
  row: ReportRow & { category?: string; location?: string },
  transactions: ApiTransaction[],
  periodLabel: string,
): ReportDetail {
  return {
    ...row,
    category: row.category ?? '-',
    location: row.location ?? '-',
    periodLabel,
    periodNote: periodLabel,
    damageNote: `Kerusakan: ${row.damage} unit`,
    transactions: transactions.map(toReportTransaction),
    photo: null,
  }
}