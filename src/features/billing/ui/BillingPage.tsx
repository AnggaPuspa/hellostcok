import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { createCheckout, getSubscription, listPlans } from '../api/billing.api.ts'
import {
  formatPeriodEnd,
  isMidtransUrl,
  periodLabel,
  rememberPendingPayment,
  subscriptionLabel,
} from '../model/billing.form.ts'
import type { Plan, Subscription } from '../model/billing.types.ts'
import { formatRupiah } from '@/shared/lib/format.ts'
import { Button } from '@/shared/ui/atoms/Button.tsx'
import { Heading } from '@/shared/ui/atoms/Heading.tsx'
import { Text } from '@/shared/ui/atoms/Text.tsx'
import { Card } from '@/shared/ui/molecules/Card.tsx'
import { PageHeader } from '@/shared/ui/molecules/PageHeader.tsx'
import { useToast } from '@/shared/ui/toast/ToastProvider.tsx'
import { failureText } from '@/shared/ui/toast/failure.ts'

export function BillingPage() {
  const toast = useToast()
  const [searchParams] = useSearchParams()
  const preselected = searchParams.get('plan')
  const [plans, setPlans] = useState<Plan[]>([])
  const [subscription, setSubscription] = useState<Subscription | null>(null)
  const [busyPlan, setBusyPlan] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([listPlans(), getSubscription()])
      .then(([planList, current]) => {
        if (!active) return
        setPlans(planList)
        setSubscription(current)
      })
      .catch((error: unknown) => {
        if (active) toast.error('Data langganan gagal dimuat.', failureText(error, 'Coba lagi.'))
      })
    return () => {
      active = false
    }
  }, [toast])

  async function subscribe(plan: Plan) {
    setBusyPlan(plan.id)
    try {
      const payment = await createCheckout(plan.id)
      if (!isMidtransUrl(payment.redirect_url)) {
        toast.error('Pembayaran gagal dibuka.', 'Alamat pembayaran tidak dikenali.')
        setBusyPlan(null)
        return
      }
      rememberPendingPayment(payment.id)
      window.location.assign(payment.redirect_url)
    } catch (error: unknown) {
      toast.error('Pesanan gagal dibuat.', failureText(error, 'Coba lagi.'))
      setBusyPlan(null)
    }
  }

  const current = plans.find((plan) => plan.id === subscription?.plan)

  return (
    <section className="dash-page">
      <PageHeader section="Langganan" detail="Pilih paket, bayar lewat Midtrans, langganan aktif otomatis." />

      <Card title="Status langganan" className="product-card">
        {subscription ? (
          <div className="billing-status">
            <Text className="billing-status-label">{subscriptionLabel[subscription.status]}</Text>
            {subscription.status !== 'none' ? (
              <Text>
                {current ? `Paket ${current.name} · ` : ''}
                {subscription.status === 'active' ? 'Berlaku sampai ' : 'Berakhir pada '}
                {formatPeriodEnd(subscription.current_period_end)}
              </Text>
            ) : (
              <Text>Pilih salah satu paket di bawah untuk mulai berlangganan.</Text>
            )}
          </div>
        ) : (
          <Text>Memuat…</Text>
        )}
      </Card>

      <Card title="Pilih paket" className="product-card">
        <div className="billing-plans">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={plan.id === preselected ? 'billing-plan is-selected' : 'billing-plan'}
            >
              <Heading level={3}>{plan.name}</Heading>
              {plan.id === preselected ? <Text className="billing-selected">Pilihan Anda</Text> : null}
              <Text className="billing-price">{formatRupiah(plan.price)}</Text>
              <Text className="billing-period">per {periodLabel(plan.months)}</Text>
              <Button block disabled={busyPlan !== null} onClick={() => void subscribe(plan)}>
                {busyPlan === plan.id
                  ? 'Membuka pembayaran…'
                  : subscription?.status === 'active'
                    ? 'Perpanjang'
                    : 'Berlangganan'}
              </Button>
            </div>
          ))}
        </div>
        <Text className="billing-note">
          Pembayaran diproses Midtrans (transfer bank, e-wallet, kartu). Perpanjangan ditambahkan setelah masa aktif
          saat ini.
        </Text>
      </Card>
    </section>
  )
}
