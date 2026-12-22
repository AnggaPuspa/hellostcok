import { api, ApiError } from '@/shared/api/client.ts'
import { uploadFile } from '@/shared/api/files.api.ts'
import { toStockHistory, toStockItem, type ApiProduct, type ApiTransaction } from '@/shared/api/mappers.ts'
import { fetchAllPages, listAll, listPage, type ListRequest } from '@/shared/api/pagination.ts'
import { nextSkuPayload, suggestionNames, uniqueSorted } from '../model/product.form.ts'
import type { StockDetailResponse, StockItem, StockInput, StockItemResponse, StockListResponse } from '../model/stock.types.ts'

async function productMap() {
  const products = await fetchAllPages<ApiProduct>('/products')
  return new Map(products.map((item) => [item.id, item]))
}

export async function loadProductMap() {
  return productMap()
}

export async function getStocks() {
  const products = await fetchAllPages<ApiProduct>('/products')
  return { data: products.map(toStockItem) } satisfies StockListResponse
}

let suggestionEndpointsMissing = false

async function suggestionsFrom(path: string) {
  try {
    return suggestionNames(await api<unknown>(path))
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status === 404) suggestionEndpointsMissing = true
    return []
  }
}

export async function getProductSuggestions(items?: StockItem[]) {
  const catalog = items ?? (await getStocks()).data
  const [categories, locations] = suggestionEndpointsMissing
    ? [[], []]
    : await Promise.all([suggestionsFrom('/products/categories'), suggestionsFrom('/products/locations')])
  return {
    categories: uniqueSorted([...categories, ...catalog.map((item) => item.category)]),
    locations: uniqueSorted([...locations, ...catalog.map((item) => item.location)]),
  }
}

export async function getNextSku() {
  try {
    return nextSkuPayload(await api<unknown>('/products/next-sku'))
  } catch {
    return ''
  }
}

export function listStocks(request: ListRequest<StockItem>, page: number, perPage: number) {
  return listPage<ApiProduct, StockItem>('/products', request, toStockItem, page, perPage)
}

export function exportStocks(request: ListRequest<StockItem>) {
  return listAll<ApiProduct, StockItem>('/products', request, toStockItem)
}

export async function lookupStock(code: string) {
  const result = await api<{
    data: { id: string; sku: string; name: string; location: string | null; stock_qty: number }
  }>(`/products/lookup?barcode=${encodeURIComponent(code)}`)
  const summary = result.data
  return {
    data: {
      id: summary.id,
      sku: summary.sku,
      name: summary.name,
      category: '',
      location: summary.location ?? '',
      quantity: summary.stock_qty,
      price: 0,
      unit: 'pcs',
      photoName: null,
      photoUploadedAt: null,
      photoData: null,
    },
  } satisfies StockItemResponse
}

export async function getStock(id: string) {
  const [product, transactions] = await Promise.all([
    api<{ data: ApiProduct }>(`/products/${id}`),
    fetchAllPages<ApiTransaction>('/inventory/transactions', { product_id: id }),
  ])
  const item = toStockItem(product.data)
  return {
    data: item,
    history: transactions.map((tx) => toStockHistory(tx, item.sku)),
  } satisfies StockDetailResponse
}

async function resolveImageId(input: StockInput) {
  if (input.imageFileId) return input.imageFileId
  if (input.photoFile) return uploadFile(input.photoFile, 'product_photo')
  return undefined
}

export async function createStock(input: StockInput) {
  const image_file_id = await resolveImageId(input)
  const result = await api<{ data: ApiProduct }>('/products', {
    method: 'POST',
    body: JSON.stringify({
      sku: input.sku.trim(),
      name: input.name.trim(),
      category: input.category.trim() || null,
      location: input.location?.trim() || null,
      ...(image_file_id ? { image_file_id } : {}),
    }),
  })
  return { data: toStockItem(result.data) } satisfies StockItemResponse
}

export async function updateStock(id: string, input: StockInput) {
  const image_file_id = await resolveImageId(input)
  const result = await api<{ data: ApiProduct }>(`/products/${id}`, {
    method: 'PUT',
    body: JSON.stringify({
      sku: input.sku.trim(),
      name: input.name.trim(),
      category: input.category.trim() || null,
      location: input.location?.trim() || null,
      ...(image_file_id ? { image_file_id } : {}),
    }),
  })
  return { data: toStockItem(result.data) } satisfies StockItemResponse
}

export async function deleteStock(id: string) {
  const detail = await api<{ data: ApiProduct }>(`/products/${id}`)
  const item = toStockItem(detail.data)
  await api(`/products/${id}`, { method: 'DELETE' })
  return { data: item } satisfies StockItemResponse
}

export async function resetStocks() {
  throw new Error('Reset stok tidak tersedia di API produksi.')
}