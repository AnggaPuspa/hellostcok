import { Link } from 'react-router'
import { formatPeriodEnd } from '../model/billing.form.ts'
import { daysLeft, planName, subscriptionLevel, useSubscription } from '../model/subscription.store.ts'

/** Dashboard notice for admins without an active plan or close to expiry. */
export function SubscriptionBanner() {
  const { phase, subscription } = useSubscription()
  if (phase !== 'ready' || !subscription) return null

  const level = subscriptionLevel(subscription)
  if (level === 'active') return null

  const end = formatPeriodEnd(subscription.current_period_end)
  const plan = planName(subscription.plan)
  const copy = {
    none: {
      title: 'Toko Anda belum berlangganan',
      body: 'Pilih paket Basic atau Pro untuk memakai Hello Stock tanpa batas.',
      cta: 'Pilih paket',
    },
    expiring: {
      title: `Paket ${plan} berakhir ${daysLeft(subscription) <= 1 ? 'hari ini atau besok' : `${daysLeft(subscription)} hari lagi`}`,
      body: `Berlaku sampai ${end}. Perpanjang sekarang, sisa masa aktif tetap dihitung.`,
      cta: 'Perpanjang',
    },
    expired: {
      title: 'Langganan Anda sudah berakhir',
      body: `Masa aktif paket ${plan} habis pada ${end}. Berlangganan lagi untuk melanjutkan.`,
      cta: 'Berlangganan lagi',
    },
  }[level]

  return (
    <div className={`sub-banner sub-banner-${level}`} role={level === 'expired' ? 'alert' : 'status'}>
      <div className="sub-banner-copy">
        <strong>{copy.title}</strong>
        <span>{copy.body}</span>
      </div>
      <Link to="/langganan" className="hs-btn hs-btn-primary hs-btn-md sub-banner-cta">
        {copy.cta}
      </Link>
    </div>
  )
}
