import { useEffect, useSyncExternalStore } from 'react'
import { getSession, logoutEvent } from '@/features/auth/model/session.ts'
import { getSubscription } from '../api/billing.api.ts'
import type { Subscription } from './billing.types.ts'

export type SubscriptionState = {
  /** idle: not asked yet, unavailable: not an admin or the request failed */
  phase: 'idle' | 'loading' | 'ready' | 'unavailable'
  subscription: Subscription | null
}

export type SubscriptionLevel = 'none' | 'active' | 'expiring' | 'expired'

export const expiringDays = 7
const dayMs = 24 * 60 * 60 * 1000

const idle: SubscriptionState = { phase: 'idle', subscription: null }
let state: SubscriptionState = idle
let owner: string | null = null
let inflight: Promise<void> | null = null
const listeners = new Set<() => void>()

function set(next: SubscriptionState) {
  state = next
  listeners.forEach((listener) => listener())
}

function reset() {
  owner = null
  inflight = null
  set(idle)
}

if (typeof window !== 'undefined') window.addEventListener(logoutEvent, reset)

/** Only admins may call GET /billing/subscription; other roles never hit it. */
export function refreshSubscription(): Promise<void> {
  const session = getSession()
  if (!session || session.role !== 'admin') {
    owner = null
    set({ phase: 'unavailable', subscription: null })
    return Promise.resolve()
  }
  if (owner !== null && owner !== session.email) reset()
  if (inflight) return inflight
  owner = session.email
  if (state.phase !== 'ready') set({ phase: 'loading', subscription: state.subscription })
  const email = session.email
  inflight = getSubscription()
    .then((subscription) => {
      if (owner === email) set({ phase: 'ready', subscription })
    })
    .catch(() => {
      if (owner === email) set({ phase: 'unavailable', subscription: state.subscription })
    })
    .finally(() => {
      inflight = null
    })
  return inflight
}

function ensureSubscription() {
  const session = getSession()
  if (!session) return
  // Retry after a failed fetch (admins only), so a transient error heals on the next mount.
  const retry = state.phase === 'unavailable' && session.role === 'admin' && !inflight
  if (state.phase === 'idle' || retry || (owner !== null && owner !== session.email)) void refreshSubscription()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Shared subscription state, fetched once per login for admins. */
export function useSubscription() {
  const current = useSyncExternalStore(subscribe, () => state)
  useEffect(ensureSubscription, [])
  return current
}

export function subscriptionLevel(subscription: Subscription | null, now = Date.now()): SubscriptionLevel {
  if (!subscription || subscription.status === 'none') return 'none'
  const end = subscription.current_period_end
  if (subscription.status === 'expired' || (end !== null && end <= now)) return 'expired'
  if (end !== null && end - now <= expiringDays * dayMs) return 'expiring'
  return 'active'
}

export function daysLeft(subscription: Subscription | null, now = Date.now()) {
  const end = subscription?.current_period_end
  if (!end) return 0
  return Math.max(0, Math.ceil((end - now) / dayMs))
}

export function planName(plan: string | null) {
  if (!plan) return ''
  return plan.charAt(0).toUpperCase() + plan.slice(1)
}
