import { api } from '@/shared/api/client.ts'
import { uploadFile } from '@/shared/api/files.api.ts'
import { conditionToApi, toReceipt, type ApiTransaction, type ApiTransactionDetail } from '@/shared/api/mappers.ts'
import { idempotencyHeaders } from '@/shared/api/idempotency.ts'
import { listAll, listPage, type ListRequest } from '@/shared/api/pagination.ts'
import { loadProductMap } from '@/features/stock/api/stock.api.ts'
import type { Receipt, ReceiptInput } from '../model/receipt.types.ts'

function typeFor(path: string) {
  return path.includes('sales') ? 'OUT' : 'IN'
}

export async function listReceipts(path: string, request: ListRequest<Receipt>, page: number, perPage: number) {
  const products = await loadProductMap()
  const map = (tx: ApiTransaction) => toReceipt(tx, products.get(tx.product_id))
  return listPage<ApiTransaction, Receipt>('/inventory/transactions', withType(path, request), map, page, perPage)
}

export async function exportReceipts(path: string, request: ListRequest<Receipt>) {
  const products = await loadProductMap()
  const map = (tx: ApiTransaction) => toReceipt(tx, products.get(tx.product_id))
  return listAll<ApiTransaction, Receipt>('/inventory/transactions', withType(path, request), map)
}

function withType(path: string, request: ListRequest<Receipt>): ListRequest<Receipt> {
  return { ...request, query: { ...request.query, type: typeFor(path) } }
}

export async function getReceipt(id: string, _path = '/receipts') {
  const detail = await api<{ data: ApiTransactionDetail }>(`/inventory/transactions/${id}`)
  const tx = detail.data
  return {
    data: toReceipt(tx, {
      id: tx.product.id,
      sku: tx.product.sku,
      name: tx.product.name,
      category: null,
      location: tx.product.location,
      stock_qty: tx.product.stock_qty,
      image_file_id: null,
      image_url: tx.qc_photo_url,
    }),
  }
}

export function updateReceiptPhoto() {
  return Promise.reject(new Error('Foto QC tidak bisa diganti setelah transaksi tersimpan.'))
}

async function resolveQcFile(input: ReceiptInput) {
  if (input.qcFileId) return input.qcFileId
  if (input.photoFile) return uploadFile(input.photoFile, 'qc_photo')
  throw new Error('Foto QC wajib diunggah.')
}

export async function createReceipt(input: ReceiptInput, path = '/receipts') {
  const products = await loadProductMap()
  const product = [...products.values()].find((item) => item.sku === input.sku)
  if (!product) throw new Error('Produk tidak ditemukan')

  const qc_file_id = await resolveQcFile(input)
  const isOut = path.includes('sales')

  if (isOut) {
    const result = await api<{ data: ApiTransaction }>('/inventory/outbound', {
      method: 'POST',
      headers: idempotencyHeaders(),
      body: JSON.stringify({
        product_id: product.id,
        qty: input.quantity,
        buyer: 'Pelanggan',
        qc_file_id,
      }),
    })
    return { data: toReceipt(result.data, product) }
  }

  const result = await api<{ data: ApiTransaction }>('/inventory/inbound', {
    method: 'POST',
    headers: idempotencyHeaders(),
    body: JSON.stringify({
      product_id: product.id,
      barcode: product.sku,
      qty: input.quantity,
      supplier: 'Penerimaan',
      condition: conditionToApi(input.condition),
      qc_file_id,
    }),
  })
  return { data: toReceipt(result.data, product) }
}