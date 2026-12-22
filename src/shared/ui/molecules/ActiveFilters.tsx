import { Button } from '../atoms/Button.tsx'
import { Chip } from '../atoms/Chip.tsx'

export type ActiveFilter = { id: string; label: string; onRemove: () => void }

type ActiveFiltersProps = {
  filters: ActiveFilter[]
  onReset: () => void
}

export function ActiveFilters({ filters, onReset }: ActiveFiltersProps) {
  if (filters.length === 0) return null
  return (
    <div className="active-filters">
      {filters.map((filter) => (
        <Chip key={filter.id} onRemove={filter.onRemove} removeLabel={`Hapus filter ${filter.label}`}>
          {filter.label}
        </Chip>
      ))}
      <Button variant="secondary" onClick={onReset}>
        Reset filter
      </Button>
    </div>
  )
}
