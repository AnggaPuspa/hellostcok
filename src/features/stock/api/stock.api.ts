import { api } from '@/shared/api/client.ts'
import { uploadFile } from '@/shared/api/files.api.ts'
import { toStockHistory, toStockItem, type ApiProduct, type ApiTransaction } from '@/shared/api/mappers.ts'
import { fetchAllPages, listAll, listPage, type ListRequest } from '@/shared/api/pagination.ts'
import type {
  NextSkuResponse,
  ProductOptionListResponse,
  StockDetailResponse,
  StockItem,
  StockInput,
  StockItemResponse,
  StockListResponse,
} from '../model/stock.types.ts'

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

export function getProductCategories() {
  return api<ProductOptionListResponse>('/products/categories')
}

export function getProductLocations() {
  return api<ProductOptionListResponse>('/products/locations')
}

export function getNextProductSku() {
  return api<NextSkuResponse>('/products/next-sku')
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