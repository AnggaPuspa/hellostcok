import { useState } from 'react'
import { periodOptions } from '@/shared/api/time-range.ts'
import type { ListPeriod } from '@/shared/lib/useListQuery.ts'
import { Button } from '../atoms/Button.tsx'
import { TextField } from '../atoms/TextField.tsx'
import { StageTabs } from './StageTabs.tsx'

type PeriodFilterProps = {
  value: ListPeriod
  from: string
  to: string
  onChange: (next: { periode?: string; from?: string; to?: string }) => void
}

const stages = [{ id: 'all', label: 'Semua' }, ...periodOptions.map((item) => ({ id: item.id, label: item.label }))]

/** Remounts when the applied dates change (for example after Reset filter) so the drafts follow. */
export function PeriodFilter(props: PeriodFilterProps) {
  return <PeriodFields key={`${props.from}|${props.to}`} {...props} />
}

function PeriodFields({ value, from, to, onChange }: PeriodFilterProps) {
  const [draftFrom, setDraftFrom] = useState(from)
  const [draftTo, setDraftTo] = useState(to)

  function select(next: string) {
    if (next === 'all') onChange({ periode: undefined, from: undefined, to: undefined })
    else if (next === 'custom') onChange({ periode: 'custom', from: draftFrom || undefined, to: draftTo || undefined })
    else onChange({ periode: next, from: undefined, to: undefined })
  }

  return (
    <div className="dash-period">
      <StageTabs value={value} onChange={select} stages={stages} />
      {value === 'custom' ? (
        <div className="dash-period-custom">
          <TextField label="Dari" name="period-from" type="date" value={draftFrom} max={draftTo || undefined} onChange={(event) => setDraftFrom(event.target.value)} />
          <TextField label="Sampai" name="period-to" type="date" value={draftTo} min={draftFrom || undefined} onChange={(event) => setDraftTo(event.target.value)} />
          <Button disabled={!draftFrom || !draftTo || draftFrom > draftTo} onClick={() => onChange({ periode: 'custom', from: draftFrom, to: draftTo })}>
            Terapkan
          </Button>
        </div>
      ) : null}
    </div>
  )
}
