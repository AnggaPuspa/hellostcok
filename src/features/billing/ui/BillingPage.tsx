import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { createCheckout, listPlans } from '../api/billing.api.ts'
import { formatPeriodEnd, isMidtransUrl, periodLabel, rememberPendingPayment } from '../model/billing.form.ts'
import type { Plan, PublicPlan } from '../model/billing.types.ts'
import {
  daysLeft,
  planName,
  refreshSubscription,
  subscriptionLevel,
  useSubscription,
} from '../model/subscription.store.ts'
import { getSession } from '@/features/auth/model/session.ts'
import { usePublicPlans } from '../model/usePublicPlans.ts'
import { formatRupiah } from '@/shared/lib/format.ts'
import { Button } from '@/shared/ui/atoms/Button.tsx'
import { Heading } from '@/shared/ui/atoms/Heading.tsx'
import { Text } from '@/shared/ui/atoms/Text.tsx'
import { homePathFor } from '@/shared/ui/layout/nav.ts'
import { PageHeader } from '@/shared/ui/molecules/PageHeader.tsx'
import { useToast } from '@/shared/ui/toast/ToastProvider.tsx'
import { failureText } from '@/shared/ui/toast/failure.ts'

type PlanView = Plan & Partial<Pick<PublicPlan, 'description' | 'features' | 'recommended' | 'price_per_month' | 'savings'>>

function StatusCard() {
  const { phase, subscription } = useSubscription()
  const level = subscriptionLevel(subscription)

  if (phase === 'unavailable' && !subscription) {
    return (
      <div className="bill-status bill-status-none" role="status">
        <Heading level={3}>Status langganan tidak tersedia</Heading>
        <Text>Hanya admin toko yang bisa melihat dan mengelola langganan.</Text>
      </div>
    )
  }
  if (!subscription) {
    return (
      <div className="bill-status bill-skeleton" aria-busy="true" aria-label="Memuat status langganan">
        <span className="bill-skel-line" />
        <span className="bill-skel-line bill-skel-short" />
      </div>
    )
  }

  const plan = planName(subscription.plan)
  const end = formatPeriodEnd(subscription.current_period_end)
  const left = daysLeft(subscription)
  const view = {
    none: { title: 'Belum berlangganan', body: 'Pilih salah satu paket di bawah. Langganan aktif otomatis setelah pembayaran berhasil.' },
    active: { title: `Aktif · Paket ${plan}`, body: `Berlaku sampai ${end} (${left} hari lagi).` },
    expiring: { title: `Hampir berakhir · Paket ${plan}`, body: `Berlaku sampai ${end}. Tinggal ${left} hari, perpanjang agar tidak terputus.` },
    expired: { title: `Berakhir · Paket ${plan}`, body: `Masa aktif habis pada ${end}. Berlangganan lagi untuk melanjutkan.` },
  }[level]

  return (
    <div className={`bill-status bill-status-${level}`} role="status" aria-live="polite">
      <span className="bill-status-dot" aria-hidden="true" />
      <div>
        <Heading level={3}>{view.title}</Heading>
        <Text>{view.body}</Text>
      </div>
    </div>
  )
}

export function BillingPage() {
  // Billing endpoints are admin-only; other roles have nothing to do here.
  const role = getSession()?.role
  if (role !== 'admin') return <Navigate to={role ? homePathFor(role) : '/login'} replace />
  return <BillingContent />
}

function BillingContent() {
  const toast = useToast()
  const [searchParams] = useSearchParams()
  const preselected = searchParams.get('plan')
  const { subscription } = useSubscription()
  const { plans: publicPlans } = usePublicPlans()
  const [plans, setPlans] = useState<Plan[] | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [busyPlan, setBusyPlan] = useState<string | null>(null)
  const locked = useRef(false)
  const level = subscriptionLevel(subscription)
  const renewing = level === 'active' || level === 'expiring' || level === 'expired'

  const load = useCallback(() => {
    void refreshSubscription()
    return listPlans()
      .then((list) => {
        setLoadFailed(false)
        setPlans(list)
      })
      .catch((error: unknown) => {
        setLoadFailed(true)
        toast.error('Paket gagal dimuat.', failureText(error, 'Periksa koneksi lalu coba lagi.'))
      })
  }, [toast])

  useEffect(() => {
    void load()
  }, [load])

  async function subscribe(plan: Plan) {
    if (locked.current) return
    locked.current = true
    setBusyPlan(plan.id)
    try {
      const payment = await createCheckout(plan.id)
      if (!isMidtransUrl(payment.redirect_url)) {
        toast.error('Halaman pembayaran tidak bisa dibuka.', 'Coba lagi, atau hubungi dukungan jika terus terjadi.')
        locked.current = false
        setBusyPlan(null)
        return
      }
      rememberPendingPayment(payment.id)
      window.location.assign(payment.redirect_url)
    } catch (error: unknown) {
      toast.error('Pesanan belum bisa dibuat.', failureText(error, 'Coba lagi sebentar lagi.'))
      locked.current = false
      setBusyPlan(null)
    }
  }

  const views: PlanView[] = (plans ?? []).map((plan) => ({
    ...plan,
    ...publicPlans.find((item) => item.id === plan.id),
    price: plan.price,
    months: plan.months,
  }))

  return (
    <section className="dash-page bill-page">
      <PageHeader section="Langganan" detail="Pilih paket, bayar lewat Midtrans, langganan aktif otomatis." />

      <StatusCard />

      <div className="bill-plans" aria-busy={plans === null && !loadFailed}>
        {plans === null && !loadFailed
          ? [0, 1].map((key) => (
              <div className="bill-plan bill-skeleton" key={key} aria-hidden="true">
                <span className="bill-skel-line bill-skel-short" />
                <span className="bill-skel-line bill-skel-big" />
                <span className="bill-skel-line" />
                <span className="bill-skel-line" />
              </div>
            ))
          : null}

        {loadFailed ? (
          <div className="bill-error" role="alert">
            <Text>Daftar paket belum bisa dimuat.</Text>
            <Button variant="secondary" onClick={() => void load()}>
              Coba lagi
            </Button>
          </div>
        ) : null}

        {views.map((plan) => {
          const chosen = plan.id === preselected
          const current = subscription?.plan === plan.id && renewing
          const busy = busyPlan === plan.id
          const perMonth = plan.price_per_month ?? Math.round(plan.price / plan.months)
          const classes = ['bill-plan', plan.recommended ? 'is-featured' : '', chosen ? 'is-selected' : ''].join(' ').trim()
          return (
            <article key={plan.id} className={classes} aria-labelledby={`plan-${plan.id}`}>
              <div className="bill-plan-tags">
                {plan.recommended ? <span className="bill-tag bill-tag-featured">Rekomendasi</span> : null}
                {current ? <span className="bill-tag">Paket Anda</span> : null}
                {chosen && !current ? <span className="bill-tag bill-tag-pick">Pilihan Anda</span> : null}
              </div>
              <Heading level={3} id={`plan-${plan.id}`}>
                {plan.name}
              </Heading>
              {plan.description ? <Text className="bill-plan-desc">{plan.description}</Text> : null}
              <Text className="bill-price">
                {formatRupiah(plan.price)}
                <span> / {periodLabel(plan.months)}</span>
              </Text>
              {plan.months > 1 ? (
                <Text className="bill-permonth">Setara {formatRupiah(perMonth)} per bulan, dibayar sekaligus.</Text>
              ) : (
                <Text className="bill-permonth">Dibayar tiap bulan, berhenti kapan saja.</Text>
              )}
              {plan.savings && plan.savings > 0 ? (
                <Text className="bill-save">Hemat {formatRupiah(plan.savings)} dibanding bayar bulanan</Text>
              ) : null}
              {plan.features?.length ? (
                <ul className="bill-features">
                  {plan.features.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
              ) : null}
              <Button
                block
                variant={plan.recommended || chosen ? 'primary' : 'secondary'}
                disabled={busyPlan !== null}
                aria-busy={busy}
                onClick={() => void subscribe(plan)}
              >
                {busy ? 'Membuka pembayaran…' : renewing ? `Perpanjang ${plan.name}` : `Berlangganan ${plan.name}`}
              </Button>
            </article>
          )
        })}
      </div>

      <Text className="bill-note">
        Pembayaran diproses Midtrans (transfer bank, e-wallet, kartu). Perpanjangan ditambahkan setelah masa aktif
        saat ini, jadi sisa hari tidak hilang.
      </Text>
    </section>
  )
}
