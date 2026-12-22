import type { StockItem } from './stock.types.ts'

export const skuHint = 'Harus unik. Gunakan barcode pemasok atau SKU pada label toko.'
export const photoRule = 'JPG atau PNG, maksimal 5 MB'
export const photoMissing = 'Foto produk belum ada.'
export const labelSizes = ['70×40 mm', '50×30 mm', '100×50 mm']
const photoBytes = 5 * 1024 * 1024

export function duplicateSkuMessage(sku: string) {
  return `SKU ${sku.trim()} sudah digunakan.`
}

export function isSkuTaken(sku: string, stocks: Pick<StockItem, 'id' | 'sku'>[], ignoreId?: string) {
  const key = sku.trim().toLowerCase()
  if (!key) return false
  return stocks.some((item) => item.id !== ignoreId && item.sku.toLowerCase() === key)
}

export function stockReadout(quantity: number, unit: string) {
  return `${quantity} ${unit.toUpperCase()} · Hanya dibaca`
}

export function canSaveProduct(
  fields: { name: string; sku: string; category: string; location: string },
  taken: boolean,
  hasPhoto: boolean,
) {
  return Boolean(
    fields.name.trim() && fields.sku.trim() && fields.category.trim() && fields.location.trim() && !taken && hasPhoto,
  )
}

export function photoProblem(file: File) {
  const allowed = file.type === 'image/jpeg' || file.type === 'image/png'
  if (!allowed || file.size > photoBytes) return photoRule
  return null
}

export function detailNotice(quantity: number, unit: string) {
  if (quantity <= 0) return null
  return `Produk tidak dapat dihapus · Masih ada stok ${quantity} ${unit.toUpperCase()} dan riwayat transaksi.`
}

export function printCount(value: string) {
  const count = Number(value)
  if (!Number.isInteger(count) || count < 1) return 0
  return count
}

export function printButtonLabel(count: number) {
  return `Cetak ${count} label`
}

export function uniqueSorted(values: Iterable<string | null | undefined>) {
  const seen = new Map<string, string>()
  for (const value of values) {
    const text = (value ?? '').trim()
    const key = text.toLowerCase()
    if (text && !seen.has(key)) seen.set(key, text)
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, 'id'))
}

export function suggestionNames(payload: unknown): string[] {
  const data = (payload as { data?: unknown } | null)?.data
  if (!Array.isArray(data)) return []
  return data
    .map((entry: unknown) => {
      if (typeof entry === 'string') return entry
      const record = entry as { name?: unknown; value?: unknown } | null
      if (typeof record?.name === 'string') return record.name
      if (typeof record?.value === 'string') return record.value
      return ''
    })
    .filter(Boolean)
}

export function nextSkuPayload(payload: unknown): string {
  const data = (payload as { data?: unknown; sku?: unknown } | null) ?? {}
  const value = data.data ?? data.sku
  if (typeof value === 'string') return value.trim()
  const nested = (value as { sku?: unknown } | null)?.sku
  return typeof nested === 'string' ? nested.trim() : ''
}

export function suggestSku(stocks: Pick<StockItem, 'id' | 'sku'>[], ignoreId?: string) {
  let max = 0
  for (const item of stocks) {
    const match = /^SKU-(\d+)$/i.exec(item.sku.trim())
    if (match) max = Math.max(max, Number(match[1]))
  }
  let next = max + 1
  let sku = `SKU-${String(next).padStart(4, '0')}`
  while (isSkuTaken(sku, stocks, ignoreId)) {
    next += 1
    sku = `SKU-${String(next).padStart(4, '0')}`
  }
  return sku
}
