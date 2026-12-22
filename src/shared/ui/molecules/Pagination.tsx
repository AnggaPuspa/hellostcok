import { Button } from '../atoms/Button.tsx'

type PaginationProps = {
  page: number
  lastPage: number
  onPage: (page: number) => void
}

export function Pagination({ page, lastPage, onPage }: PaginationProps) {
  if (lastPage <= 1) return null
  return (
    <span className="hs-pagination">
      <Button variant="secondary" disabled={page <= 1} aria-label="Halaman sebelumnya" onClick={() => onPage(page - 1)}>
        ‹
      </Button>
      <span className="hs-pagination-status" aria-current="page">
        {page} dari {lastPage}
      </span>
      <Button variant="secondary" disabled={page >= lastPage} aria-label="Halaman berikutnya" onClick={() => onPage(page + 1)}>
        ›
      </Button>
    </span>
  )
}
