import { api } from '@/shared/api/client.ts'

type PageMeta = { page: number; per_page: number; total: number; last_page: number }

type Paged<T> = { data: T[]; meta: PageMeta }

export async function fetchAllPages<T>(
  path: string,
  query: Record<string, string | undefined> = {},
  perPage = 100,
): Promise<T[]> {
  const items: T[] = []
  let page = 1

  while (true) {
    const params = new URLSearchParams({ page: String(page), per_page: String(perPage) })
    for (const [key, value] of Object.entries(query)) {
      if (value) params.set(key, value)
    }
    const chunk = await api<Paged<T>>(`${path}?${params.toString()}`)
    items.push(...chunk.data)
    if (page >= chunk.meta.last_page) break
    page += 1
  }

  return items
}