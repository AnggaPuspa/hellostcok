import type { Session, Role } from '@/features/auth/model/session.ts'
import type { DashboardView } from '@/features/dashboard/model/dashboard.types.ts'
import type { Damage } from '@/features/damage/model/damage.types.ts'
import type { Opname } from '@/features/opname/model/opname.types.ts'
import type { Receipt } from '@/features/receipt/model/receipt.types.ts'
import type { ReportDetail, ReportList, ReportRow, ReportTransaction } from '@/features/report/model/report.types.ts'
import type { StockHistory, StockItem } from '@/features/stock/model/stock.types.ts'
import { formatPeriodLabel } from '@/shared/api/time-range.ts'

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
  return new Date(ms).toISOString()
}

function formatTimestamp(ms: number) {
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

export function toDashboardView(
  summary: {
    cards: { stock_total: number; inbound_qty: number; outbound_qty: number; adjust_qty: number }
    recent_transactions: ApiTransaction[]
    units_on_hold: number
  },
  productMap: Map<string, ApiProduct>,
): DashboardView {
  const greetedAt = formatTimestamp(Date.now())
  return {
    section: 'Dashboard',
    greetedAt,
    summary: {
      title: 'Ringkasan hari ini',
      meta: 'Data dari Hello Stock API',
      chip: 'Live',
      metrics: [
        {
          label: 'Total stok',
          value: String(summary.cards.stock_total),
          tone: 'up',
          note: 'Unit tercatat',
          detail: `${summary.units_on_hold} unit ditahan (rusak)`,
        },
        {
          label: 'Penerimaan',
          value: String(summary.cards.inbound_qty),
          tone: 'up',
          note: 'IN hari ini',
          detail: 'Qty masuk',
        },
        {
          label: 'Penjualan',
          value: String(summary.cards.outbound_qty),
          tone: 'down',
          note: 'OUT hari ini',
          detail: 'Qty keluar',
        },
        {
          label: 'Koreksi',
          value: String(summary.cards.adjust_qty),
          tone: 'up',
          note: 'ADJUST',
          detail: 'Qty koreksi opname',
        },
      ],
    },
    performance: {
      title: 'Pergerakan stok',
      range: 'Hari ini',
      average: summary.cards.inbound_qty + summary.cards.outbound_qty,
      averageLabel: 'Total transaksi qty',
      score: String(summary.recent_transactions.length),
      scoreLabel: 'Transaksi terbaru',
      months: [
        { label: 'IN', value: summary.cards.inbound_qty },
        { label: 'OUT', value: summary.cards.outbound_qty, peak: summary.cards.outbound_qty > summary.cards.inbound_qty },
        { label: 'ADJ', value: summary.cards.adjust_qty },
      ],
    },
    history: {
      title: 'Aktivitas terbaru',
      meta: greetedAt,
      items: summary.recent_transactions.slice(0, 8).map((tx) => {
        const product = productMap.get(tx.product_id)
        const delta = tx.type === 'OUT' ? `−${tx.qty}` : `+${tx.qty}`
        return {
          title: product?.name ?? tx.code,
          delta,
          tone: tx.type === 'OUT' ? 'down' : 'up',
          time: formatTimestamp(tx.created_at),
          amount: product?.sku ?? tx.type,
        }
      }),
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