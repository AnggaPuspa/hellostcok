export type Plan = {
  id: string
  name: string
  price: number
  months: number
  currency: string
}

export type SubscriptionStatus = 'none' | 'active' | 'expired'

export type Subscription = {
  status: SubscriptionStatus
  plan: string | null
  current_period_end: number | null
}

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'expired'

export type Payment = {
  id: string
  order_id: string
  plan: string
  amount: number
  status: PaymentStatus
  snap_token: string | null
  redirect_url: string | null
  payment_type: string | null
  paid_at: number | null
  created_at: number
  updated_at: number
}

export type PublicPlan = Plan & {
  description: string
  features: string[]
  recommended: boolean
  price_per_month: number
  savings: number
}
