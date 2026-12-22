import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { getPayment } from '../api/billing.api.ts'
import {
  forgetPendingPayment,
  paymentIdFromOrder,
  paymentLabel,
  pendingPaymentId,
} from '../model/billing.form.ts'
import type { Payment } from '../model/billing.types.ts'
import { formatRupiah } from '@/shared/lib/format.ts'
import { Button } from '@/shared/ui/atoms/Button.tsx'
import { Text } from '@/shared/ui/atoms/Text.tsx'
import { Card } from '@/shared/ui/molecules/Card.tsx'
import { PageHeader } from '@/shared/ui/molecules/PageHeader.tsx'

const pollMs = 3000
const maxPolls = 40

export function BillingFinishPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const paymentId = paymentIdFromOrder(params.get('order_id')) ?? pendingPaymentId()
  const [payment, setPayment] = useState<Payment | null>(null)
  const [failed, setFailed] = useState(false)
  const [timedOut, setTimedOut] = useState(false)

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
  }, [paymentId])

  let message = 'Memeriksa pembayaran…'
  if (!paymentId) message = 'Pesanan tidak ditemukan.'
  else if (failed) message = 'Status pembayaran gagal dimuat. Buka halaman Langganan untuk melihat status terbaru.'
  else if (payment?.status === 'paid') message = 'Pembayaran berhasil. Langganan Anda sudah aktif.'
  else if (payment?.status === 'failed') message = 'Pembayaran gagal. Silakan coba lagi.'
  else if (payment?.status === 'expired') message = 'Pembayaran kedaluwarsa. Silakan buat pesanan baru.'
  else if (timedOut) message = 'Pembayaran belum terkonfirmasi. Status akan diperbarui otomatis setelah Midtrans mengirim notifikasi.'
  else if (payment) message = 'Menunggu konfirmasi pembayaran…'

  return (
    <section className="dash-page">
      <PageHeader section="Langganan" detail="Status pembayaran" />
      <Card title="Hasil pembayaran" className="product-card">
        <div className="billing-status">
          <Text className="billing-status-label">{payment ? paymentLabel[payment.status] : 'Memeriksa'}</Text>
          <Text>{message}</Text>
          {payment ? (
            <Text>
              {payment.order_id} · {formatRupiah(payment.amount)}
            </Text>
          ) : null}
        </div>
        <Button onClick={() => navigate('/langganan')}>Kembali ke Langganan</Button>
      </Card>
    </section>
  )
}
