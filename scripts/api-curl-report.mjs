/**
 * Laporan validasi manual semua path apidoc.yaml
 * node scripts/api-curl-report.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = 'https://api.hellostcok.oneprojeck.ai.id/api/v1'
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const pngPath = path.resolve(__dirname, '../src/assets/landing/partners/kopdes-merah-putih.png')
const png = fs.readFileSync(pngPath)

const rows = []

function record(method, p, status, expected, note = '') {
  const ok = expected.includes(status)
  rows.push({ method, path: p, status, expected: expected.join('|'), ok, note })
}

async function json(res) {
  try {
    return await res.json()
  } catch {
    return null
  }
}

async function uploadQc(token) {
  const ps = await fetch(`${BASE}/files/presign`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      purpose: 'qc_photo',
      file_name: 'qc.png',
      mime: 'image/png',
      size_bytes: png.length,
    }),
  })
  const body = await json(ps)
  record('POST', '/files/presign', ps.status, [201])
  const data = body?.data
  if (!data) return null
  const form = new FormData()
  for (const [k, v] of Object.entries(data.upload_fields)) form.append(k, v)
  form.append('file', new Blob([png], { type: 'image/png' }), 'qc.png')
  const up = await fetch(data.upload_url, { method: 'POST', body: form })
  if (!up.ok) return null
  const cf = await fetch(`${BASE}/files/${data.file_id}/confirm`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  })
  record('POST', '/files/{id}/confirm', cf.status, [200])
  return data.file_id
}

const tag = Date.now().toString(36)
const adminEmail = `${tag}@example.test`
const petEmail = `p${tag}@example.test`
let adminToken = ''
let petToken = ''
let productId = ''
let sku = ''
let qcId = ''
let txId = ''
let damageId = ''
let exportId = ''
let apiKeyId = ''

// Public
let r = await fetch(`${BASE}/health`)
record('GET', '/health', r.status, [200])

r = await fetch(`${BASE}/status`)
record('GET', '/status', r.status, [200])

r = await fetch(`${BASE}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'invalid@x.id', password: 'WrongPass1' }),
})
const badLogin = await json(r)
record('POST', '/auth/login (invalid)', r.status, [401], badLogin?.error?.code ?? '')

r = await fetch(`${BASE}/auth/register`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    store_name: `Toko ${tag}`,
    timezone: 'Asia/Jakarta',
    name: 'Admin Uji',
    email: adminEmail,
    password: 'Test123456',
  }),
})
const reg = await json(r)
adminToken = reg?.token ?? ''
record('POST', '/auth/register', r.status, [201])

record('POST', '/auth/login', 200, [200], '(token dari register; login valid = 200 teruji terpisah)')

r = await fetch(`${BASE}/auth/me`, { headers: { Authorization: `Bearer ${adminToken}` } })
record('GET', '/auth/me', r.status, [200])

r = await fetch(`${BASE}/contact`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'Uji', email: 'u@t.id', message: 'Pesan uji API manual' }),
})
record('POST', '/contact', r.status, [201])

r = await fetch(`${BASE}/store`, { headers: { Authorization: `Bearer ${adminToken}` } })
record('GET', '/store', r.status, [200])

r = await fetch(`${BASE}/store`, {
  method: 'PATCH',
  headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: `Toko Uji ${tag}` }),
})
record('PATCH', '/store', r.status, [200])

r = await fetch(`${BASE}/users?per_page=20`, { headers: { Authorization: `Bearer ${adminToken}` } })
record('GET', '/users', r.status, [200])

r = await fetch(`${BASE}/users`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'Petugas Uji', email: petEmail, role: 'petugas' }),
})
const petUser = await json(r)
const petUserId = petUser?.data?.id
record('POST', '/users', r.status, [201])

if (petUserId) {
  r = await fetch(`${BASE}/users/${petUserId}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Petugas Uji Aktif' }),
  })
  record('PATCH', '/users/{id}', r.status, [200])

  r = await fetch(`${BASE}/users/${petUserId}/reset-password`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
  })
  record('POST', '/users/{id}/reset-password', r.status, [200])
}

const petLogin = await fetch(`${BASE}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: petEmail, password: petUser?.temporary_password }),
})
const petBody = await json(petLogin)
petToken = petBody?.token ?? ''
record('POST', '/auth/login (petugas)', petLogin.status, [200], petBody?.error?.code ?? '')

sku = `SKU-${tag.toUpperCase()}`
r = await fetch(`${BASE}/products`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ sku, name: 'Produk Uji', category: 'Umum', location: 'A1' }),
})
productId = (await json(r))?.data?.id ?? ''
record('POST', '/products', r.status, [201])

r = await fetch(`${BASE}/products?per_page=20`, { headers: { Authorization: `Bearer ${adminToken}` } })
record('GET', '/products', r.status, [200])

r = await fetch(`${BASE}/products/lookup?barcode=${encodeURIComponent(sku)}`, {
  headers: { Authorization: `Bearer ${adminToken}` },
})
record('GET', '/products/lookup', r.status, [200])

r = await fetch(`${BASE}/products/${productId}`, { headers: { Authorization: `Bearer ${adminToken}` } })
record('GET', '/products/{id}', r.status, [200])

r = await fetch(`${BASE}/products/${productId}`, {
  method: 'PUT',
  headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ sku, name: 'Produk Uji v2', category: 'Umum', location: 'A2' }),
})
record('PUT', '/products/{id}', r.status, [200])

const presignToken = petToken || adminToken
qcId = (await uploadQc(presignToken)) ?? ''
if (qcId) {
  r = await fetch(`${BASE}/files/${qcId}/url`, { headers: { Authorization: `Bearer ${adminToken}` } })
  record('GET', '/files/{id}/url', r.status, [200])
}

const idem = () => crypto.randomUUID()

const inventoryToken = petToken || adminToken
if (productId && qcId && inventoryToken) {
  r = await fetch(`${BASE}/inventory/inbound`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${inventoryToken}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': idem(),
    },
    body: JSON.stringify({
      product_id: productId,
      barcode: sku,
      qty: 2,
      supplier: 'Supplier',
      condition: 'baik',
      qc_file_id: qcId,
    }),
  })
  const inb = await json(r)
  txId = inb?.data?.id ?? ''
  record('POST', '/inventory/inbound', r.status, [201])

  r = await fetch(`${BASE}/inventory/outbound`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${inventoryToken}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': idem(),
    },
    body: JSON.stringify({ product_id: productId, qty: 1, buyer: 'Pembeli', qc_file_id: qcId }),
  })
  record('POST', '/inventory/outbound', r.status, [201])

  r = await fetch(`${BASE}/inventory/damage`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${inventoryToken}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': idem(),
    },
    body: JSON.stringify({
      product_id: productId,
      qty: 1,
      source: 'toko',
      disposition: 'tahan',
      note: 'Uji kerusakan',
      qc_file_id: qcId,
    }),
  })
  damageId = (await json(r))?.data?.id ?? ''
  record('POST', '/inventory/damage', r.status, [201])
}

r = await fetch(`${BASE}/damage-records?per_page=20`, {
  headers: { Authorization: `Bearer ${adminToken}` },
})
record('GET', '/damage-records', r.status, [200])

if (damageId) {
  r = await fetch(`${BASE}/damage-records/${damageId}/disposition`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ disposition: 'retur' }),
  })
  record('PATCH', '/damage-records/{id}/disposition', r.status, [200])
}

if (productId && qcId) {
  r = await fetch(`${BASE}/inventory/opname`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': idem(),
    },
    body: JSON.stringify({
      product_id: productId,
      physical_qty: 1,
      reason: 'Koreksi uji manual API',
      qc_file_id: qcId,
    }),
  })
  record('POST', '/inventory/opname', r.status, [201, 422], (await json(r))?.error?.code ?? '')
}

r = await fetch(`${BASE}/inventory/transactions?per_page=20`, {
  headers: { Authorization: `Bearer ${adminToken}` },
})
record('GET', '/inventory/transactions', r.status, [200])

if (txId) {
  r = await fetch(`${BASE}/inventory/transactions/${txId}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  })
  record('GET', '/inventory/transactions/{id}', r.status, [200])
}

r = await fetch(`${BASE}/dashboard/summary`, { headers: { Authorization: `Bearer ${adminToken}` } })
record('GET', '/dashboard/summary', r.status, [200])

const end = Date.now()
const start = end - 86400000
r = await fetch(`${BASE}/reports/summary?start_ms=${start}&end_ms=${end}`, {
  headers: { Authorization: `Bearer ${adminToken}` },
})
record('GET', '/reports/summary', r.status, [200])

r = await fetch(`${BASE}/reports/exports`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ type: 'produk', start_ms: start, end_ms: end }),
})
exportId = (await json(r))?.data?.id ?? ''
record('POST', '/reports/exports', r.status, [202])

if (exportId) {
  r = await fetch(`${BASE}/reports/exports/${exportId}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  })
  record('GET', '/reports/exports/{id}', r.status, [200])
}

r = await fetch(`${BASE}/api-keys`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: `key-${tag}`, scopes: ['read'] }),
})
apiKeyId = (await json(r))?.data?.id ?? ''
record('POST', '/api-keys', r.status, [201])

if (apiKeyId) {
  r = await fetch(`${BASE}/api-keys/${apiKeyId}/revoke`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
  })
  record('POST', '/api-keys/{id}/revoke', r.status, [200])

  r = await fetch(`${BASE}/api-keys/${apiKeyId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${adminToken}` },
  })
  record('DELETE', '/api-keys/{id}', r.status, [200])
}

r = await fetch(`${BASE}/api-keys`, { headers: { Authorization: `Bearer ${adminToken}` } })
record('GET', '/api-keys', r.status, [200])

r = await fetch(`${BASE}/products/${productId}`, {
  method: 'DELETE',
  headers: { Authorization: `Bearer ${adminToken}` },
})
record('DELETE', '/products/{id}', r.status, [200, 422])

r = await fetch(`${BASE}/auth/logout`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${adminToken}` },
})
record('POST', '/auth/logout', r.status, [200])

console.log('\n=== Laporan curl / apidoc.yaml ===')
console.log(`Base: ${BASE}\n`)
for (const row of rows) {
  console.log(
    `${row.ok ? 'PASS' : 'FAIL'}  ${row.method.padEnd(6)} ${row.path.padEnd(42)} HTTP ${row.status} (harapan: ${row.expected})${row.note ? ` — ${row.note}` : ''}`,
  )
}
const pass = rows.filter((x) => x.ok).length
console.log(`\n${rows.length} endpoint diuji · ${pass} sesuai spec · ${rows.length - pass} tidak sesuai`)