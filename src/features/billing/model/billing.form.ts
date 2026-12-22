import type { PaymentStatus, SubscriptionStatus } from './billing.types.ts'

const pendingPaymentKey = 'hello-stock-pending-payment'
const orderPrefix = 'HS-'
const paymentIdPattern = /^[0-9a-f]{24}$/i

export const subscriptionLabel: Record<SubscriptionStatus, string> = {
  none: 'Belum berlangganan',
  active: 'Aktif',
  expired: 'Berakhir',
}

export const paymentLabel: Record<PaymentStatus, string> = {
  pending: 'Menunggu pembayaran',
  paid: 'Berhasil',
  failed: 'Gagal',
  expired: 'Kedaluwarsa',
}

export function periodLabel(months: number) {
  return months % 12 === 0 ? `${months / 12} tahun` : `${months} bulan`
}

export function formatPeriodEnd(ms: number | null) {
  if (ms === null) return '-'
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(ms))
}

/** Midtrans finish URL carries `order_id=HS-<payment id>`. */
export function paymentIdFromOrder(orderId: string | null) {
  if (!orderId) return null
  const id = orderId.startsWith(orderPrefix) ? orderId.slice(orderPrefix.length) : orderId
  return paymentIdPattern.test(id) ? id : null
}

export function rememberPendingPayment(id: string) {
  sessionStorage.setItem(pendingPaymentKey, id)
}

export function pendingPaymentId() {
  const id = sessionStorage.getItem(pendingPaymentKey)
  return id && paymentIdPattern.test(id) ? id : null
}

export function forgetPendingPayment() {
  sessionStorage.removeItem(pendingPaymentKey)
}

/** Only ever send the browser to a Midtrans payment page. */
export function isMidtransUrl(value: string | null): value is string {
  if (!value) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && (url.hostname === 'midtrans.com' || url.hostname.endsWith('.midtrans.com'))
  } catch {
    return false
  }
}
