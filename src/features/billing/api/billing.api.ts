import { api } from '@/shared/api/client.ts'
import type { Payment, Plan, PublicPlan, Subscription } from '../model/billing.types.ts'

export async function listPlans() {
  const result = await api<{ data: Plan[] }>('/billing/plans')
  return result.data
}

export async function getSubscription() {
  const result = await api<{ data: Subscription }>('/billing/subscription')
  return result.data
}

export async function createCheckout(plan: string) {
  const result = await api<{ data: Payment }>('/billing/checkout', {
    method: 'POST',
    body: JSON.stringify({ plan }),
  })
  return result.data
}

export async function getPayment(id: string) {
  const result = await api<{ data: Payment }>(`/billing/payments/${id}`)
  return result.data
}

/** Public catalog, no login needed. Returns [] when the endpoint is missing or empty. */
export async function listPublicPlans() {
  const result = await api<{ data: PublicPlan[] }>('/billing/plans/public')
  return result.data
}
