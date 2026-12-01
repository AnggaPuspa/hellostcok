/**
 * Smoke test semua path di apidoc.yaml ke production API.
 * Jalankan: node scripts/api-smoke-test.mjs
 */
const BASE = (process.env.API_BASE_URL || 'https://api.hellostcok.oneprojeck.ai.id/api/v1').replace(/\/$/, '')

const results = []
let token = ''
let userId = ''
let productId = ''
let transactionId = ''
let damageId = ''
let fileId = ''
let exportId = ''
let apiKeyId = ''

function stamp() {
  return Date.now().toString(36)
}

async function request(method, path, { auth = false, body, headers = {}, expect = [] } = {}) {
  const url = `${BASE}${path.startsWith('/') ? path : `/${path}`}`
  const h = { Accept: 'application/json', ...headers }
  if (body !== undefined) h['Content-Type'] = 'application/json'
  if (auth && token) h.Authorization = `Bearer ${token}`

  let res
  let text = ''
  try {
    res = await fetch(url, {
      method,
      headers: h,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
    text = await res.text()
  } catch (err) {
    results.push({ method, path, status: 0, ok: false, note: String(err.message || err) })
    return null
  }

  let json = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = null
  }

  const ok = expect.length ? expect.includes(res.status) : res.ok
  const note = ok
    ? 'OK'
    : (json?.error?.message || text.slice(0, 120) || res.statusText)

  results.push({ method, path, status: res.status, ok, note })
  if (!ok && expect.length === 0) {
    console.error(`FAIL ${method} ${path} → ${res.status}: ${note}`)
  }

  return { res, json, status: res.status }
}

function row(name) {
  return results.filter((r) => r.path.includes(name) || `${r.method} ${r.path}`.includes(name))
}

async function main() {
  console.log(`Base: ${BASE}\n`)

  // —— Public ——
  await request('GET', '/health')
  await request('GET', '/status')

  const email = `smoke-${stamp()}@example.test`
  const password = 'SmokeTest12'
  const reg = await request('POST', '/auth/register', {
    body: {
      store_name: `Toko Smoke ${stamp()}`,
      timezone: 'Asia/Jakarta',
      name: 'Smoke Admin',
      email,
      password,
    },
    expect: [201],
  })
  if (reg?.json?.token) {
    token = reg.json.token
    userId = reg.json.user?.id ?? ''
    console.log('Registered + token OK')
  } else {
    const login = await request('POST', '/auth/login', {
      body: { email, password },
      expect: [200],
    })
    token = login?.json?.token ?? ''
    userId = login?.json?.user?.id ?? ''
  }

  if (!token) {
    console.error('No token — stopping')
    printTable()
    process.exit(1)
  }

  await request('GET', '/auth/me', { auth: true })
  await request('POST', '/contact', {
    body: { name: 'Smoke', email: 'smoke@test.id', message: 'Tes kontak smoke API.' },
    expect: [201],
  })
  await request('GET', '/store', { auth: true })
  await request('PATCH', '/store', {
    auth: true,
    body: { name: `Toko Smoke Updated ${stamp().slice(0, 6)}` },
  })

  // Users
  await request('GET', '/users?page=1&per_page=20', { auth: true })
  const newUser = await request('POST', '/users', {
    auth: true,
    body: { name: 'Petugas Smoke', email: `petugas-${stamp()}@example.test`, role: 'petugas' },
    expect: [201],
  })
  const petugasId = newUser?.json?.data?.id
  if (petugasId) {
    await request('PATCH', `/users/${petugasId}`, { auth: true, body: { is_active: true } })
    await request('POST', `/users/${petugasId}/reset-password`, { auth: true, expect: [200] })
  }
  if (userId) {
    await request('PATCH', `/users/${userId}`, { auth: true, body: { name: 'Smoke Admin' } })
  }

  // Products
  const sku = `SKU-${stamp().toUpperCase()}`
  const created = await request('POST', '/products', {
    auth: true,
    body: { sku, name: 'Produk Smoke Test', category: 'Umum', location: 'Rak A1' },
    expect: [201],
  })
  productId = created?.json?.data?.id ?? ''
  await request('GET', '/products?page=1&per_page=20', { auth: true })
  await request('GET', `/products/lookup?barcode=${encodeURIComponent(sku)}`, { auth: true })
  if (productId) {
    await request('GET', `/products/${productId}`, { auth: true })
    await request('PUT', `/products/${productId}`, {
      auth: true,
      body: { sku, name: 'Produk Smoke Updated', category: 'Umum', location: 'Rak A2' },
    })
  }

  // Files (presign — tanpa upload fisik ke R2)
  const presign = await request('POST', '/files/presign', {
    auth: true,
    body: {
      purpose: 'qc_photo',
      file_name: 'smoke.jpg',
      mime: 'image/jpeg',
      size_bytes: 2048,
    },
    expect: [201],
  })
  fileId = presign?.json?.data?.file_id ?? ''
  if (fileId) {
    await request('GET', `/files/${fileId}/url`, { auth: true, expect: [200, 404, 410, 422] })
    // confirm tanpa upload → biasanya 404/422, tetap validasi route ada
    await request('POST', `/files/${fileId}/confirm`, { auth: true, expect: [200, 404, 422] })
  }

  // Inventory dengan qc dummy — expect 422 jika file belum confirmed
  const idem = () => crypto.randomUUID()
  if (productId) {
    await request('POST', '/inventory/inbound', {
      auth: true,
      headers: { 'Idempotency-Key': idem() },
      body: {
        product_id: productId,
        barcode: sku,
        qty: 2,
        supplier: 'Smoke Supplier',
        condition: 'baik',
        qc_file_id: fileId || '000000000000000000000001',
      },
      expect: [201, 404, 422],
    })
    await request('GET', '/inventory/transactions?type=IN&per_page=10', { auth: true })
    const txs = await request('GET', '/inventory/transactions?per_page=5', { auth: true })
    transactionId = txs?.json?.data?.[0]?.id ?? ''

    if (transactionId) {
      await request('GET', `/inventory/transactions/${transactionId}`, { auth: true })
    }

    await request('POST', '/inventory/outbound', {
      auth: true,
      headers: { 'Idempotency-Key': idem() },
      body: {
        product_id: productId,
        qty: 1,
        buyer: 'Smoke Buyer',
        qc_file_id: fileId || '000000000000000000000001',
      },
      expect: [201, 422],
    })

    await request('POST', '/inventory/damage', {
      auth: true,
      headers: { 'Idempotency-Key': idem() },
      body: {
        product_id: productId,
        qty: 1,
        source: 'toko',
        disposition: 'tahan',
        note: 'Smoke damage test',
        qc_file_id: fileId || '000000000000000000000001',
      },
      expect: [201, 422],
    })

    await request('GET', '/damage-records?per_page=10', { auth: true })
    const dmg = await request('GET', '/damage-records?per_page=1', { auth: true })
    damageId = dmg?.json?.data?.[0]?.id ?? ''
    if (damageId) {
      await request('PATCH', `/damage-records/${damageId}/disposition`, {
        auth: true,
        body: { disposition: 'retur' },
        expect: [200, 422],
      })
    }

    await request('POST', '/inventory/opname', {
      auth: true,
      headers: { 'Idempotency-Key': idem() },
      body: {
        product_id: productId,
        physical_qty: 0,
        reason: 'Smoke opname adjustment',
        qc_file_id: fileId || '000000000000000000000001',
      },
      expect: [201, 422],
    })
  }

  const now = Date.now()
  const start = now - 24 * 60 * 60 * 1000
  await request('GET', `/dashboard/summary`, { auth: true })
  await request('GET', `/reports/summary?start_ms=${start}&end_ms=${now}`, { auth: true })
  if (productId) {
    await request('GET', `/reports/summary?start_ms=${start}&end_ms=${now}&product_id=${productId}`, {
      auth: true,
    })
  }

  const exp = await request('POST', '/reports/exports', {
    auth: true,
    body: { type: 'produk', start_ms: start, end_ms: now },
    expect: [202],
  })
  exportId = exp?.json?.data?.id ?? ''
  if (exportId) {
    await request('GET', `/reports/exports/${exportId}`, { auth: true })
  }

  const key = await request('POST', '/api-keys', {
    auth: true,
    body: { name: `smoke-key-${stamp()}`, scopes: ['read'] },
    expect: [201],
  })
  apiKeyId = key?.json?.data?.id ?? ''
  if (apiKeyId) {
    await request('POST', `/api-keys/${apiKeyId}/revoke`, { auth: true, expect: [200] })
    await request('DELETE', `/api-keys/${apiKeyId}`, { auth: true, expect: [200, 422] })
  }
  await request('GET', '/api-keys', { auth: true })

  await request('POST', '/auth/logout', { auth: true, expect: [200] })
  await request('GET', '/auth/me', { auth: true, expect: [401] })

  // Cleanup product (may fail if has history)
  if (productId) {
    await request('DELETE', `/products/${productId}`, { auth: true, expect: [200, 422] })
  }

  printTable()
  const failed = results.filter((r) => !r.ok && !r.path.includes('confirm') && r.status !== 0)
  const critical = results.filter((r) => {
    if (r.ok) return false
  // presign confirm/inventory may 422 without real upload
    const soft = ['confirm', '/inventory/', '/files/']
    if (soft.some((s) => r.path.includes(s)) && [404, 422].includes(r.status)) return false
    return true
  })
  console.log(`\nTotal: ${results.length} | OK: ${results.filter((r) => r.ok).length} | Critical fail: ${critical.length}`)
  process.exit(critical.length ? 1 : 0)
}

function printTable() {
  console.log('\n--- Hasil smoke test ---')
  for (const r of results) {
    const mark = r.ok ? '✓' : '✗'
    console.log(`${mark} ${r.method.padEnd(6)} ${r.path.padEnd(50)} ${r.status} ${r.note}`)
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})