/**
 * Smoke test lengkap + upload JPEG kecil untuk QC file.
 */
const BASE = 'https://api.hellostcok.oneprojeck.ai.id/api/v1'

// 1x1 JPEG minimal
const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCwAA//2Q==',
  'base64',
)

const results = []
let token = ''
let productId = ''
let sku = ''
let fileId = ''
let damageId = ''
let transactionId = ''

async function call(method, path, opts = {}) {
  const { auth, body, headers = {}, expect } = opts
  const url = `${BASE}${path}`
  const h = { Accept: 'application/json', ...headers }
  if (body !== undefined && !(body instanceof Buffer) && !(body instanceof FormData)) {
    h['Content-Type'] = 'application/json'
  }
  if (auth && token) h.Authorization = `Bearer ${token}`

  const res = await fetch(url, {
    method,
    headers: h,
    body:
      body instanceof Buffer || body instanceof FormData
        ? body
        : body !== undefined
          ? JSON.stringify(body)
          : undefined,
  })
  const text = await res.text()
  let json = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = null
  }
  const ok = expect ? expect.includes(res.status) : res.ok
  const note = json?.error?.message || (ok ? 'OK' : text.slice(0, 100))
  results.push({ method, path: path.split('?')[0], status: res.status, ok, note })
  return { res, json, status: res.status }
}

async function uploadQcFile() {
  const ps = await call('POST', '/files/presign', {
    auth: true,
    body: { purpose: 'qc_photo', file_name: 'qc-smoke.jpg', mime: 'image/jpeg', size_bytes: JPEG.length },
    expect: [201],
  })
  const d = ps.json?.data
  if (!d?.file_id) throw new Error('presign gagal')

  const uploadHeaders = { ...(d.upload_headers || {}), 'Content-Type': 'image/jpeg' }
  const up = await fetch(d.upload_url, { method: d.method, headers: uploadHeaders, body: JPEG })
  if (!up.ok) {
    results.push({ method: 'PUT', path: '(R2 upload)', status: up.status, ok: false, note: 'upload ke storage gagal' })
    return null
  }

  const cf = await call('POST', `/files/${d.file_id}/confirm`, { auth: true, expect: [200] })
  return cf.ok ? d.file_id : null
}

async function main() {
  const tag = Date.now().toString(36)
  const email = `curl-${tag}@example.test`
  const pw = 'CurlTest1234'

  await call('GET', '/health')
  await call('GET', '/status')

  await call('POST', '/auth/register', {
    body: {
      store_name: `Curl Toko ${tag}`,
      timezone: 'Asia/Jakarta',
      name: 'Curl Admin',
      email,
      password: pw,
    },
    expect: [201],
  })

  const loginOnly = await call('POST', '/auth/login', {
    body: { email, password: pw },
    expect: [200],
  })
  token = loginOnly.json?.token
  if (!token) throw new Error('login gagal')

  await call('GET', '/auth/me', { auth: true })
  await call('POST', '/contact', {
    body: { name: 'Curl', email: 'c@t.id', message: 'Halo dari smoke curl' },
    expect: [201],
  })

  sku = `CURL-${tag.toUpperCase()}`
  const prod = await call('POST', '/products', {
    auth: true,
    body: { sku, name: 'Produk Curl', category: 'Test', location: 'A1' },
    expect: [201],
  })
  productId = prod.json?.data?.id

  await call('GET', '/products')
  await call('GET', `/products/lookup?barcode=${encodeURIComponent(sku)}`, { auth: true })
  await call('GET', `/products/${productId}`, { auth: true })
  await call('PUT', `/products/${productId}`, {
    auth: true,
    body: { sku, name: 'Produk Curl v2', category: 'Test', location: 'A2' },
  })

  await call('GET', '/store', { auth: true })
  await call('PATCH', '/store', { auth: true, body: { timezone: 'Asia/Jakarta' } })
  await call('GET', '/users', { auth: true })

  fileId = await uploadQcFile()
  if (fileId) {
    await call('GET', `/files/${fileId}/url`, { auth: true, expect: [200] })
  }

  const idem = () => crypto.randomUUID()
  if (productId && fileId) {
    const inbound = await call('POST', '/inventory/inbound', {
      auth: true,
      headers: { 'Idempotency-Key': idem() },
      body: {
        product_id: productId,
        barcode: sku,
        qty: 3,
        supplier: 'Supplier Curl',
        condition: 'baik',
        qc_file_id: fileId,
      },
      expect: [201],
    })
    transactionId = inbound.json?.data?.id

    await call('POST', '/inventory/outbound', {
      auth: true,
      headers: { 'Idempotency-Key': idem() },
      body: { product_id: productId, qty: 1, buyer: 'Pembeli', qc_file_id: fileId },
      expect: [201],
    })

    const dmg = await call('POST', '/inventory/damage', {
      auth: true,
      headers: { 'Idempotency-Key': idem() },
      body: {
        product_id: productId,
        qty: 1,
        source: 'toko',
        disposition: 'tahan',
        note: 'Curl damage',
        qc_file_id: fileId,
      },
      expect: [201],
    })
    damageId = dmg.json?.data?.id

    await call('POST', '/inventory/opname', {
      auth: true,
      headers: { 'Idempotency-Key': idem() },
      body: {
        product_id: productId,
        physical_qty: 2,
        reason: 'Koreksi curl smoke',
        qc_file_id: fileId,
      },
      expect: [201, 422],
    })
  }

  await call('GET', '/inventory/transactions', { auth: true })
  if (transactionId) await call('GET', `/inventory/transactions/${transactionId}`, { auth: true })

  await call('GET', '/damage-records', { auth: true })
  if (damageId) {
    await call('PATCH', `/damage-records/${damageId}/disposition`, {
      auth: true,
      body: { disposition: 'retur' },
      expect: [200],
    })
  }

  const end = Date.now()
  const start = end - 86400000
  await call('GET', `/dashboard/summary`, { auth: true })
  await call('GET', `/reports/summary?start_ms=${start}&end_ms=${end}`, { auth: true })

  const exp = await call('POST', '/reports/exports', {
    auth: true,
    body: { type: 'produk', start_ms: start, end_ms: end },
    expect: [202],
  })
  const exportId = exp.json?.data?.id
  if (exportId) await call('GET', `/reports/exports/${exportId}`, { auth: true })

  const key = await call('POST', '/api-keys', {
    auth: true,
    body: { name: `key-${tag}`, scopes: ['read'] },
    expect: [201],
  })
  const keyId = key.json?.data?.id
  if (keyId) {
    await call('POST', `/api-keys/${keyId}/revoke`, { auth: true })
    await call('DELETE', `/api-keys/${keyId}`, { auth: true })
  }
  await call('GET', '/api-keys', { auth: true })

  // DELETE product akan gagal jika ada riwayat (422) — itu valid
  if (productId) await call('DELETE', `/products/${productId}`, { auth: true, expect: [200, 422] })

  await call('POST', '/auth/logout', { auth: true })

  console.log('\n=== API SMOKE (dengan upload QC) ===\n')
  for (const r of results) {
    console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.method} ${r.path} → ${r.status} (${r.note})`)
  }
  const fail = results.filter((r) => !r.ok)
  console.log(`\n${results.length} panggilan | ${results.length - fail.length} lulus | ${fail.length} gagal`)
}

main().catch(console.error)