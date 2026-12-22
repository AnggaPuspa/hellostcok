import { periodOptions } from '@/shared/api/time-range.ts'
import { SelectField } from '../atoms/SelectField.tsx'
import { TextField } from '../atoms/TextField.tsx'

type PeriodFilterProps = {
  periode: string
  from: string
  to: string
  onChange: (next: { periode?: string; from?: string; to?: string }) => void
}

/** Period fields for a filter popover. The parent keeps the draft and applies it. */
export function PeriodFilter({ periode, from, to, onChange }: PeriodFilterProps) {
  return (
    <>
      <SelectField label="Periode" name="filter-period" value={periode} onChange={(event) => onChange({ periode: event.target.value, ...(event.target.value === 'custom' ? {} : { from: '', to: '' }) })}>
        <option value="">Semua periode</option>
        {periodOptions.map((item) => (
          <option key={item.id} value={item.id}>
            {item.label}
          </option>
        ))}
      </SelectField>
      {periode === 'custom' ? (
        <div className="filter-dates">
          <TextField label="Dari" name="filter-from" type="date" value={from} max={to || undefined} onChange={(event) => onChange({ from: event.target.value })} />
          <TextField label="Sampai" name="filter-to" type="date" value={to} min={from || undefined} onChange={(event) => onChange({ to: event.target.value })} />
        </div>
      ) : null}
    </>
  )
}
