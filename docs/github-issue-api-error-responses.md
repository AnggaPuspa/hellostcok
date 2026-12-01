# [Bug] Respons error API tidak sesuai OpenAPI — banyak kasus mengembalikan 500 INTERNAL_ERROR

**Base URL:** `https://api.hellostcok.oneprojeck.ai.id/api/v1`  
**Referensi kontrak:** Hello Stock API OpenAPI 1.20.0 (`apidoc.yaml`)  
**Diverifikasi:** smoke test manual (fetch/curl) — Desember 2025  

---

## Ringkasan

Beberapa jalur error mengembalikan **HTTP 500** dengan `error.code: INTERNAL_ERROR`, padahal spesifikasi OpenAPI mendefinisikan **401 / 403 / 422** dengan kode error spesifik (`INVALID_CREDENTIALS`, `FORBIDDEN_ROLE`, `SKU_DUPLICATE`, dll.).

Hal ini mempersulit integrasi frontend (Hello Stock web) karena tidak bisa membedakan validasi, hak akses, dan kesalahan server.

---

## Bug #1 — Login kredensial salah

| | |
|---|---|
| **Endpoint** | `POST /auth/login` |
| **Request** | `{ "email": "valid@example.test", "password": "WrongPass1" }` |
| **Harapan (spec)** | **401** — `INVALID_CREDENTIALS` |
| **Aktual** | **500** — `INTERNAL_ERROR` |

**Catatan:** `GET` tanpa token → **401** `UNAUTHENTICATED` sudah benar. Terlalu banyak percobaan dengan password kosong bisa **429** `TOO_MANY_ATTEMPTS` (sesuai spec).

---

## Bug #2 — SKU duplikat saat buat produk

| | |
|---|---|
| **Endpoint** | `POST /products` (admin, Bearer token valid) |
| **Request** | SKU sama dua kali berturut-turut |
| **Harapan (spec)** | **422** — `SKU_DUPLICATE` / validasi |
| **Aktual** | **500** — `INTERNAL_ERROR` pada request kedua |

---

## Bug #3 — File URL tanpa unggahan

| | |
|---|---|
| **Endpoint** | `GET /files/{id}/url` |
| **Langkah** | `POST /files/presign` → **tanpa** upload ke storage → `GET .../url` |
| **Harapan (spec)** | **404** atau **422** |
| **Aktual** | **500** — `INTERNAL_ERROR` |

---

## Bug #4 — Konfirmasi file tanpa unggahan

| | |
|---|---|
| **Endpoint** | `POST /files/{id}/confirm` |
| **Langkah** | Presign saja, tidak upload |
| **Harapan (spec)** | **404** (objek belum ada) atau **422** |
| **Aktual** | **500** — `INTERNAL_ERROR` |

---

## Bug #5 — Role admin memanggil inbound (QC valid)

| | |
|---|---|
| **Endpoint** | `POST /inventory/inbound` |
| **Role** | **admin** (bukan petugas) |
| **QC** | File sudah presign + upload Cloudinary + confirm sukses |
| **Harapan (spec)** | **403** — `FORBIDDEN_ROLE` |
| **Aktual** | **500** — `INTERNAL_ERROR` |

**Konfirmasi positif:** user **petugas** + QC valid → **201** (mis. kode `IN-20261202-001`).

---

## Bug #6 — QC file tidak valid (petugas)

| | |
|---|---|
| **Endpoint** | `POST /inventory/inbound` |
| **Role** | **petugas** |
| **Request** | `qc_file_id: "000000000000000000000000"` (belum confirm / tidak ada) |
| **Harapan (spec)** | **422** — validasi / foto |
| **Aktual** | **500** — `INTERNAL_ERROR` |

---

## Yang sudah sesuai (tidak perlu diubah untuk kasus ini)

- `GET /health`, `GET /status` → 200  
- Register, contact, store, users, products (happy path)  
- Alur QC lengkap: presign → upload (POST Cloudinary) → confirm → `GET /files/{id}/url` → 200  
- Inventory inbound/outbound sebagai **petugas** dengan QC valid  
- Logout → token invalid → **401** pada request berikutnya  

---

## Rekomendasi perbaikan

1. Tangkap kasus bisnis/validasi di handler dan kembalikan **`ErrorEnvelope`** dengan status HTTP yang ada di OpenAPI (jangan lempar ke generic 500).
2. Pastikan mapper exception → `ErrorCode` (mis. duplicate key → `SKU_DUPLICATE` + 422).
3. Tambahkan test kontrak (PHPUnit/API) untuk skenario negatif di atas agar tidak regress.

---

## Lampiran

- Frontend consumer: `webuashellostcok` (integrasi production API)
- Script repro lokal: `scripts/api-curl-report.mjs`, `scripts/api-smoke-test.mjs`