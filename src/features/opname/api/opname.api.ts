import { api } from '@/shared/api/client.ts'
import { uploadFile } from '@/shared/api/files.api.ts'
import { toOpname, type ApiTransaction } from '@/shared/api/mappers.ts'
import { idempotencyHeaders } from '@/shared/api/idempotency.ts'
import { fetchAllPages } from '@/shared/api/pagination.ts'
import { loadProductMap } from '@/features/stock/api/stock.api.ts'
import type { OpnameInput } from '../model/opname.types.ts'

async function listOpnameRows() {
  const [rows, products] = await Promise.all([
    fetchAllPages<ApiTransaction>('/inventory/transactions', { type: 'ADJUST' }),
    loadProductMap(),
  ])
  return rows.map((tx) => toOpname(tx, products.get(tx.product_id)))
}

export async function getOpnames() {
  return { data: await listOpnameRows() }
}

export async function getOpname(id: string) {
  const detail = await api<{ data: ApiTransaction & { product: { sku: string; name: string; location: string | null } } }>(
    `/inventory/transactions/${id}`,
  )
  const tx = detail.data
  return {
    data: toOpname(tx, {
      id: tx.product_id,
      sku: tx.product.sku,
      name: tx.product.name,
      category: null,
      location: tx.product.location,
      stock_qty: tx.stock_after,
      image_file_id: null,
      image_url: null,
    }),
  }
}

export async function createOpname(input: OpnameInput) {
  const products = await loadProductMap()
  const product = [...products.values()].find((item) => item.sku === input.sku)
  if (!product) throw new Error('Produk tidak ditemukan')

  if (!input.qcFileId && !input.photoFile) {
    throw new Error('Foto bukti opname wajib diunggah.')
  }

  const qc_file_id = input.qcFileId ?? (await uploadFile(input.photoFile!, 'qc_photo'))

  const result = await api<{ data: ApiTransaction }>('/inventory/opname', {
    method: 'POST',
    headers: idempotencyHeaders(),
    body: JSON.stringify({
      product_id: product.id,
      physical_qty: input.counted,
      reason: input.reason,
      qc_file_id,
    }),
  })

  return { data: toOpname(result.data, product) }
}