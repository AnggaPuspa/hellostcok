import { api } from '@/shared/api/client.ts'

export type PageMeta = { page: number; per_page: number; total: number; last_page: number }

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

export type PageResult<T> = { data: T[]; meta: PageMeta }

export type ListRequest<Row> = {
  query: Record<string, string | undefined>
  /** Filters the API cannot do. When set, every page is fetched and paged locally. */
  keep?: (row: Row) => boolean
}

function toParams(query: Record<string, string | undefined>, page: number, perPage: number) {
  const params = new URLSearchParams({ page: String(page), per_page: String(perPage) })
  for (const [key, value] of Object.entries(query)) {
    if (value) params.set(key, value)
  }
  return params
}

export async function fetchPage<T>(
  path: string,
  query: Record<string, string | undefined>,
  page: number,
  perPage: number,
): Promise<PageResult<T>> {
  return api<Paged<T>>(`${path}?${toParams(query, page, perPage).toString()}`)
}

export async function listPage<Raw, Row>(
  path: string,
  request: ListRequest<Row>,
  map: (raw: Raw) => Row,
  page: number,
  perPage: number,
): Promise<PageResult<Row>> {
  const { keep } = request
  if (!keep) {
    const result = await fetchPage<Raw>(path, request.query, page, perPage)
    return { data: result.data.map(map), meta: result.meta }
  }
  const rows = (await fetchAllPages<Raw>(path, request.query)).map(map).filter(keep)
  const lastPage = Math.max(1, Math.ceil(rows.length / perPage))
  const current = Math.min(page, lastPage)
  return {
    data: rows.slice((current - 1) * perPage, current * perPage),
    meta: { page: current, per_page: perPage, total: rows.length, last_page: lastPage },
  }
}

export async function listAll<Raw, Row>(path: string, request: ListRequest<Row>, map: (raw: Raw) => Row) {
  const rows = (await fetchAllPages<Raw>(path, request.query)).map(map)
  return request.keep ? rows.filter(request.keep) : rows
}
