import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { periodToMs, type PeriodRange } from '@/shared/api/time-range.ts'

export const perPageOptions = [10, 25, 50, 100]
const periodIds: PeriodRange[] = ['today', '7d', '30d', 'month', 'custom']
const isoDay = /^\d{4}-\d{2}-\d{2}$/

export type ListPeriod = PeriodRange | 'all'

/** Filters, sort, period and paging for a list page, kept in the URL query string. */
export function useListQuery() {
  const [params, setParams] = useSearchParams()

  const rawPage = Number(params.get('page'))
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1
  const rawPerPage = Number(params.get('per_page'))
  const perPage = perPageOptions.includes(rawPerPage) ? rawPerPage : 25

  const rawRange = params.get('periode') as PeriodRange | null
  const range: ListPeriod = rawRange && periodIds.includes(rawRange) ? rawRange : 'all'
  const from = isoDay.test(params.get('from') ?? '') ? (params.get('from') as string) : ''
  const to = isoDay.test(params.get('to') ?? '') ? (params.get('to') as string) : ''
  const customReady = range !== 'custom' || (from !== '' && to !== '' && from <= to)

  const periodMs = useMemo(
    () => (range === 'all' || !customReady ? null : periodToMs(range, from, to)),
    [range, from, to, customReady],
  )

  const update = useCallback(
    (patch: Record<string, string | undefined>) => {
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          for (const [key, value] of Object.entries(patch)) {
            if (value) next.set(key, value)
            else next.delete(key)
          }
          if (!('page' in patch)) next.delete('page')
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  const reset = useCallback(() => setParams({}, { replace: true }), [setParams])

  return {
    get: (name: string) => params.get(name) ?? '',
    key: params.toString(),
    page,
    perPage,
    range,
    from,
    to,
    periodMs,
    hasFilters: [...params.keys()].some((name) => name !== 'page' && name !== 'per_page'),
    update,
    reset,
  }
}

/** Text input that writes to the URL after the user stops typing. */
export function useSearchInput(value: string, commit: (next: string) => void, delay = 300) {
  const [draft, setDraft] = useState<string | null>(null)

  useEffect(() => {
    if (draft === null) return
    const timer = setTimeout(() => {
      commit(draft)
      setDraft(null)
    }, delay)
    return () => clearTimeout(timer)
  }, [draft, commit, delay])

  return [draft ?? value, setDraft] as const
}
