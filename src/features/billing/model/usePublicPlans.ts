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

/** Loads the public catalog; falls back to the built-in Basic/Pro list on any failure. */
export function usePublicPlans() {
  const [plans, setPlans] = useState<PublicPlan[]>(cached ?? fallbackPlans)
  const [loading, setLoading] = useState(cached === null)

  useEffect(() => {
    if (cached) return
    let active = true
    listPublicPlans()
      .then((list) => {
        if (valid(list)) cached = list
        if (active && cached) setPlans(cached)
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return { plans, loading }
}
