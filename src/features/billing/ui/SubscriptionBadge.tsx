import { Link } from 'react-router'
import { formatPeriodEnd } from '../model/billing.form.ts'
import { daysLeft, planName, subscriptionLevel, useSubscription } from '../model/subscription.store.ts'

/** Header chip showing plan and remaining time. Renders nothing for non-admins. */
export function SubscriptionBadge() {
  const { phase, subscription } = useSubscription()
  if (phase === 'idle' || phase === 'unavailable' || !subscription) return null

  const level = subscriptionLevel(subscription)
  const left = daysLeft(subscription)
  let label = 'Belum berlangganan'
  if (level === 'expired') label = 'Langganan berakhir'
  else if (level === 'expiring') label = `${planName(subscription.plan)} · ${left} hari lagi`
  else if (level === 'active') label = `Paket ${planName(subscription.plan)}`

  const title =
    level === 'none'
      ? 'Pilih paket untuk mulai berlangganan'
      : `${level === 'expired' ? 'Berakhir pada' : 'Aktif sampai'} ${formatPeriodEnd(subscription.current_period_end)}`

  return (
    <Link to="/langganan" className={`sub-badge sub-badge-${level}`} title={title} aria-label={`${label}. ${title}`}>
      <span className="sub-badge-dot" aria-hidden="true" />
      <span className="sub-badge-text">{label}</span>
    </Link>
  )
}
