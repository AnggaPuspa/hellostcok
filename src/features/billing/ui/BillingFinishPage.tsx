import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { getPayment } from '../api/billing.api.ts'
import { forgetPendingPayment, formatPeriodEnd, paymentIdFromOrder, pendingPaymentId } from '../model/billing.form.ts'
import type { Payment } from '../model/billing.types.ts'
import { planName, refreshSubscription, useSubscription } from '../model/subscription.store.ts'
import { formatRupiah } from '@/shared/lib/format.ts'
import { Button } from '@/shared/ui/atoms/Button.tsx'
import { Heading } from '@/shared/ui/atoms/Heading.tsx'
import { Text } from '@/shared/ui/atoms/Text.tsx'
import { PageHeader } from '@/shared/ui/molecules/PageHeader.tsx'

const pollMs = 3000
const maxPolls = 40

type View = 'checking' | 'paid' | 'pending' | 'failed' | 'expired' | 'timeout' | 'error' | 'missing'

export function BillingFinishPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const paymentId = paymentIdFromOrder(params.get('order_id')) ?? pendingPaymentId()
  const { subscription } = useSubscription()
  const [payment, setPayment] = useState<Payment | null>(null)
  const [failed, setFailed] = useState(false)
  const [timedOut, setTimedOut] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!paymentId) return
    let active = true
    let polls = 0
    let timer: ReturnType<typeof setTimeout> | undefined

    async function check(id: string) {
      try {
        const result = await getPayment(id)
        if (!active) return
        setPayment(result)
        if (result.status !== 'pending') {
          forgetPendingPayment()
          if (result.status === 'paid') void refreshSubscription()
          return
        }
      } catch {
        if (!active) return
        setFailed(true)
        return
      }
      polls += 1
      if (polls >= maxPolls) {
        setTimedOut(true)
        return
      }
      timer = setTimeout(() => void check(id), pollMs)
    }

    void check(paymentId)
    return () => {
      active = false
      if (timer) clearTimeout(timer)
    }
  }, [paymentId, attempt])

  function retry() {
    setFailed(false)
    setTimedOut(false)
    setAttempt((count) => count + 1)
  }

  let view: View = 'checking'
  if (!paymentId) view = 'missing'
  else if (failed) view = 'error'
  else if (payment?.status === 'paid') view = 'paid'
  else if (payment?.status === 'failed') view = 'failed'
  else if (payment?.status === 'expired') view = 'expired'
  else if (timedOut) view = 'timeout'
  else if (payment) view = 'pending'

  const copy: Record<View, { tone: string; title: string; body: string }> = {
    checking: { tone: 'wait', title: 'Memeriksa pembayaran', body: 'Mohon tunggu sebentar, kami sedang memeriksa pembayaran Anda.' },
    pending: { tone: 'wait', title: 'Menunggu konfirmasi', body: 'Pembayaran sudah diterima Midtrans dan sedang dikonfirmasi. Halaman ini diperbarui otomatis.' },
    paid: {
      tone: 'ok',
      title: 'Pembayaran berhasil',
      body: subscription?.current_period_end
        ? `Paket ${planName(subscription.plan)} aktif sampai ${formatPeriodEnd(subscription.current_period_end)}.`
        : 'Langganan Anda sudah aktif.',
    },
    failed: { tone: 'bad', title: 'Pembayaran gagal', body: 'Pembayaran tidak berhasil dan Anda tidak dikenai biaya. Silakan coba lagi.' },
    expired: { tone: 'bad', title: 'Pembayaran kedaluwarsa', body: 'Waktu pembayaran habis. Buat pesanan baru untuk melanjutkan.' },
    timeout: {
      tone: 'wait',
      title: 'Belum terkonfirmasi',
      body: 'Konfirmasi belum kami terima. Jika Anda sudah membayar, langganan aktif otomatis begitu Midtrans mengirim notifikasi. Cek lagi sebentar lagi.',
    },
    error: { tone: 'bad', title: 'Status gagal dimuat', body: 'Kami tidak bisa memeriksa pembayaran saat ini. Coba lagi atau buka halaman Langganan.' },
    missing: { tone: 'bad', title: 'Pesanan tidak ditemukan', body: 'Buka halaman Langganan untuk melihat status terbaru.' },
  }
  const { tone, title, body } = copy[view]

  return (
    <section className="dash-page bill-page">
      <PageHeader section="Langganan" detail="Hasil pembayaran" />
      <div className={`bill-result bill-result-${tone}`} role="status" aria-live="polite">
        <span className="bill-result-icon" aria-hidden="true">
          {tone === 'ok' ? '✓' : tone === 'bad' ? '!' : <span className="bill-spinner" />}
        </span>
        <Heading level={2}>{title}</Heading>
        <Text>{body}</Text>
        {payment ? (
          <Text className="bill-result-meta">
            {payment.order_id} · {formatRupiah(payment.amount)}
          </Text>
        ) : null}
        <div className="bill-result-actions">
          {view === 'paid' ? <Button onClick={() => navigate('/dashboard')}>Ke dashboard</Button> : null}
          {view === 'timeout' || view === 'error' ? (
            <Button onClick={retry}>Periksa lagi</Button>
          ) : null}
          {view === 'failed' || view === 'expired' ? (
            <Button onClick={() => navigate('/langganan')}>Pilih paket lagi</Button>
          ) : (
            <Button variant="secondary" onClick={() => navigate('/langganan')}>
              {view === 'paid' ? 'Lihat langganan' : 'Kembali ke Langganan'}
            </Button>
          )}
        </div>
      </div>
    </section>
  )
}
