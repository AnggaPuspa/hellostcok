import type { PublicPlan } from './billing.types.ts'

const features = [
  'Manajemen stok produk',
  'Penerimaan, penjualan, dan opname',
  'Pencatatan barang rusak',
  'Laporan dan ekspor CSV',
  'Pengguna multi-peran',
]

/**
 * Decorative copy for BillingPage when the public endpoint fails. Prices here
 * may be stale and are never displayed: BillingPage takes price and months from
 * the authenticated /billing/plans response, and the landing page shows an
 * unavailable state instead.
 */
export const fallbackPlans: PublicPlan[] = [
  {
    id: 'basic',
    name: 'Basic',
    price: 29000,
    months: 1,
    currency: 'IDR',
    description: 'Bayar bulanan, fleksibel.',
    features,
    recommended: false,
    price_per_month: 29000,
    savings: 0,
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 790000,
    months: 12,
    currency: 'IDR',
    description: 'Bayar sekali setahun, tanpa perpanjangan tiap bulan.',
    features,
    recommended: true,
    price_per_month: Math.round(790000 / 12),
    savings: 0,
  },
]
