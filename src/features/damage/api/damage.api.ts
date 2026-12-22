import { api } from '@/shared/api/client.ts'
import { uploadFile } from '@/shared/api/files.api.ts'
import {
  dispositionToApi,
  toDamage,
  type ApiDamageRecord,
} from '@/shared/api/mappers.ts'
import { idempotencyHeaders } from '@/shared/api/idempotency.ts'
import { fetchAllPages, listAll, listPage, type ListRequest } from '@/shared/api/pagination.ts'
import { loadProductMap } from '@/features/stock/api/stock.api.ts'
import type { Damage, DamageInput } from '../model/damage.types.ts'

async function loadDamages() {
  const [records, products] = await Promise.all([
    fetchAllPages<ApiDamageRecord>('/damage-records'),
    loadProductMap(),
  ])
  return records.map((record) => toDamage(record, products.get(record.product_id)))
}

export async function listDamages(request: ListRequest<Damage>, page: number, perPage: number) {
  const products = await loadProductMap()
  const map = (record: ApiDamageRecord) => toDamage(record, products.get(record.product_id))
  return listPage<ApiDamageRecord, Damage>('/damage-records', request, map, page, perPage)
}

export async function exportDamages(request: ListRequest<Damage>) {
  const products = await loadProductMap()
  const map = (record: ApiDamageRecord) => toDamage(record, products.get(record.product_id))
  return listAll<ApiDamageRecord, Damage>('/damage-records', request, map)
}

export async function getDamages() {
  return { data: await loadDamages() }
}

export async function getDamage(id: string) {
  const [records, products] = await Promise.all([
    fetchAllPages<ApiDamageRecord>('/damage-records'),
    loadProductMap(),
  ])
  const raw = records.find((item) => item.id === id)
  if (!raw) throw new Error('Catatan rusak tidak ditemukan')
  const product = products.get(raw.product_id)
  return {
    data: toDamage(raw, product),
    stock: product?.stock_qty ?? 0,
  }
}

async function resolveQcFile(input: DamageInput) {
  if (input.qcFileId) return input.qcFileId
  if (input.photoFile) return uploadFile(input.photoFile, 'qc_photo')
  if (/^[0-9a-fA-F]{24}$/.test(input.photoName)) return input.photoName
  throw new Error('Foto QC wajib diunggah.')
}

export async function createDamage(input: DamageInput) {
  const products = await loadProductMap()
  const product = [...products.values()].find((item) => item.sku === input.sku)
  if (!product) throw new Error('Produk tidak ditemukan')

  const qc_file_id = await resolveQcFile(input)
  const result = await api<{ data: ApiDamageRecord }>('/inventory/damage', {
    method: 'POST',
    headers: idempotencyHeaders(),
    body: JSON.stringify({
      product_id: product.id,
      qty: input.quantity,
      source: 'toko',
      disposition: dispositionToApi(input.disposition),
      note: input.note,
      qc_file_id,
    }),
  })

  const refreshed = await loadProductMap()
  const updatedProduct = refreshed.get(product.id)
  return {
    data: toDamage(result.data, updatedProduct),
    stock: updatedProduct?.stock_qty ?? product.stock_qty,
  }
}

export async function updateDamage(id: string, body: { disposition?: string; photoName?: string }) {
  if (body.photoName) {
    throw new Error('Ubah foto QC tidak didukung API.')
  }
  const result = body.disposition
    ? await api<{ data: ApiDamageRecord }>(`/damage-records/${id}/disposition`, {
        method: 'PATCH',
        body: JSON.stringify({ disposition: dispositionToApi(body.disposition) }),
      })
    : await (async () => {
        const raw = (await fetchAllPages<ApiDamageRecord>('/damage-records')).find((item) => item.id === id)
        if (!raw) throw new Error('Catatan tidak ditemukan')
        return { data: raw }
      })()

  const products = await loadProductMap()
  const product = products.get(result.data.product_id)
  return {
    data: toDamage(result.data, product),
    stock: product?.stock_qty ?? 0,
  }
}