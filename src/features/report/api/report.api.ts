import { api } from '@/shared/api/client.ts'
import { toReportDetail, toReportList, type ApiTransaction } from '@/shared/api/mappers.ts'
import { formatPeriodLabel, reportRangeToMs } from '@/shared/api/time-range.ts'
import { loadProductMap } from '@/features/stock/api/stock.api.ts'
import type { ReportDetail, ReportList, ReportRange } from '../model/report.types.ts'

export type ReportQuery = {
  range: ReportRange
  sku?: string
  from?: string
  to?: string
}

async function fetchSummary(query: ReportQuery) {
  const { start_ms, end_ms } = reportRangeToMs(query.range, query.from, query.to)
  const products = await loadProductMap()
  const product = query.sku ? [...products.values()].find((item) => item.sku === query.sku) : undefined
  const suffix = product ? `&product_id=${encodeURIComponent(product.id)}` : ''
  return api<{
    data: {
      rows: Array<{
        product_id: string
        sku: string
        name: string
        stock_start: number
        in_qty: number
        out_qty: number
        adjust_qty: number
        damage_qty: number
        stock_end: number
      }>
      transactions: ApiTransaction[]
      damage_summary: { tahan: number; retur: number; musnah: number }
    }
  }>(`/reports/summary?start_ms=${start_ms}&end_ms=${end_ms}${suffix}`)
}

export async function getReport(query: ReportQuery) {
  const result = await fetchSummary(query)
  return toReportList(result.data, query.range, query.from, query.to) satisfies ReportList
}

export async function getReportDetail(sku: string, query: ReportQuery) {
  const fullQuery = { ...query, sku }
  const [result, products] = await Promise.all([fetchSummary(fullQuery), loadProductMap()])
  const product = [...products.values()].find((item) => item.sku === sku)
  const row = result.data.rows.find((item) => item.sku === sku)
  if (!row || !product) throw new Error('Laporan produk tidak ditemukan')

  const periodLabel = formatPeriodLabel(query.range, query.from, query.to)
  const mapped = toReportList(result.data, query.range, query.from, query.to).data.find((item) => item.sku === sku)
  if (!mapped) throw new Error('Laporan produk tidak ditemukan')

  return {
    data: toReportDetail(
      {
        ...mapped,
        category: product.category ?? '-',
        location: product.location ?? '-',
      },
      result.data.transactions.filter((tx) => tx.product_id === product.id),
      periodLabel,
    ) satisfies ReportDetail,
  }
}

export async function exportReport(query: ReportQuery) {
  const { start_ms, end_ms } = reportRangeToMs(query.range, query.from, query.to)
  const products = await loadProductMap()
  const product = query.sku ? [...products.values()].find((item) => item.sku === query.sku) : undefined

  const created = await api<{
    data: { id: string; status: string; download_url: string | null }
  }>('/reports/exports', {
    method: 'POST',
    body: JSON.stringify({
      type: 'produk',
      start_ms,
      end_ms,
      ...(product ? { product_id: product.id } : {}),
    }),
  })

  let job = created.data
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (job.status === 'siap' && job.download_url) break
    if (job.status === 'gagal') throw new Error('Ekspor gagal diproses')
    await new Promise((resolve) => window.setTimeout(resolve, 800))
    const next = await api<{ data: typeof job }>(`/reports/exports/${job.id}`)
    job = next.data
  }

  if (!job.download_url) throw new Error('File ekspor belum siap')

  const response = await fetch(job.download_url)
  if (!response.ok) throw new Error('Unduh CSV gagal')
  const blob = await response.blob()
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  return { blob, fileName: `laporan-stok-${stamp}.csv` }
}