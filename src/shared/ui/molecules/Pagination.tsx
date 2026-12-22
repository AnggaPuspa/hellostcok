import { perPageOptions } from '@/shared/lib/useListQuery.ts'
import { Button } from '../atoms/Button.tsx'
import { SelectField } from '../atoms/SelectField.tsx'

type PaginationProps = {
  page: number
  lastPage: number
  perPage: number
  onPage: (page: number) => void
  onPerPage: (perPage: number) => void
}

function pageNumbers(page: number, lastPage: number) {
  const wanted = new Set([1, lastPage, page - 1, page, page + 1])
  return [...wanted].filter((item) => item >= 1 && item <= lastPage).sort((a, b) => a - b)
}

export function Pagination({ page, lastPage, perPage, onPage, onPerPage }: PaginationProps) {
  const numbers = pageNumbers(page, lastPage)
  return (
    <div className="hs-pagination">
      <SelectField className="hs-pagination-size" label="Per halaman" name="per-page" value={perPage} onChange={(event) => onPerPage(Number(event.target.value))}>
        {perPageOptions.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </SelectField>
      <Button variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Sebelumnya
      </Button>
      {numbers.map((item, index) => (
        <span key={item} className="hs-pagination-item">
          {index > 0 && item - numbers[index - 1] > 1 ? '…' : null}
          <Button
            variant={item === page ? 'primary' : 'secondary'}
            aria-current={item === page ? 'page' : undefined}
            onClick={() => onPage(item)}
          >
            {item}
          </Button>
        </span>
      ))}
      <Button variant="secondary" disabled={page >= lastPage} onClick={() => onPage(page + 1)}>
        Berikutnya
      </Button>
    </div>
  )
}
