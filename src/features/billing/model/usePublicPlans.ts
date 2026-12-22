import { useEffect, useState } from 'react'
import { listPublicPlans } from '../api/billing.api.ts'
import { fallbackPlans } from './publicPlans.ts'
import type { PublicPlan } from './billing.types.ts'

let cached: PublicPlan[] | null = null

function valid(plans: PublicPlan[]) {
  return (
    Array.isArray(plans) &&
    plans.length > 0 &&
    plans.every((plan) => plan.id && typeof plan.price === 'number' && plan.months > 0)
  )
}

/**
 * Loads the public catalog. On failure `failed` is true and `plans` holds the
 * built-in list, which is only safe for decoration (names, copy) because prices
 * can drift from the backend. The landing page must not show those prices.
 */
export function usePublicPlans() {
  const [plans, setPlans] = useState<PublicPlan[]>(cached ?? fallbackPlans)
  const [loading, setLoading] = useState(cached === null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (cached) return
    let active = true
    listPublicPlans()
      .then((list) => {
        if (valid(list)) cached = list
        if (active && cached) setPlans(cached)
        else if (active) setFailed(true)
      })
      .catch(() => {
        if (active) setFailed(true)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return { plans, loading, failed }
}
