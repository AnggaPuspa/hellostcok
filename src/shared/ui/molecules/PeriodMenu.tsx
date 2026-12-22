import { useState } from 'react'
import { periodLabel, periodOptions, type PeriodRange } from '@/shared/api/time-range.ts'
import { usePopover } from '@/shared/lib/usePopover.ts'
import { Button } from '../atoms/Button.tsx'
import { TextField } from '../atoms/TextField.tsx'

type PeriodMenuProps = {
  value: PeriodRange
  from: string
  to: string
  onSelect: (range: Exclude<PeriodRange, 'custom'>) => void
  onCustom: (from: string, to: string) => void
}

const labels: Record<PeriodRange, string> = {
  today: 'Hari ini',
  '7d': '7 hari terakhir',
  '30d': '30 hari terakhir',
  month: 'Bulan ini',
  custom: 'Rentang tanggal',
}

const presets = periodOptions.filter((item) => item.id !== 'custom')

function MenuBody({ value, from, to, onSelect, onCustom, onDone }: PeriodMenuProps & { onDone: () => void }) {
  const [custom, setCustom] = useState(value === 'custom')
  const [draftFrom, setDraftFrom] = useState(from)
  const [draftTo, setDraftTo] = useState(to)

  return (
    <>
      {presets.map((item) => (
        <Button
          key={item.id}
          variant="soft"
          className={!custom && value === item.id ? 'period-item is-selected' : 'period-item'}
          role="menuitemradio"
          aria-checked={!custom && value === item.id}
          onClick={() => {
            onSelect(item.id as Exclude<PeriodRange, 'custom'>)
            onDone()
          }}
        >
          {item.label}
        </Button>
      ))}
      <Button
        variant="soft"
        className={custom ? 'period-item is-selected' : 'period-item'}
        role="menuitemradio"
        aria-checked={custom}
        onClick={() => setCustom(true)}
      >
        Rentang tanggal...
      </Button>
      {custom ? (
        <div className="period-custom">
          <TextField label="Dari" name="period-from" type="date" value={draftFrom} max={draftTo || undefined} onChange={(event) => setDraftFrom(event.target.value)} />
          <TextField label="Sampai" name="period-to" type="date" value={draftTo} min={draftFrom || undefined} onChange={(event) => setDraftTo(event.target.value)} />
          <Button
            disabled={!draftFrom || !draftTo || draftFrom > draftTo}
            onClick={() => {
              onCustom(draftFrom, draftTo)
              onDone()
            }}
          >
            Terapkan
          </Button>
        </div>
      ) : null}
    </>
  )
}

/** Compact period dropdown for the page header. */
export function PeriodMenu(props: PeriodMenuProps) {
  const { open, setOpen, close, rootRef, triggerRef, panelRef } = usePopover()
  const label = props.value === 'custom' ? (props.from && props.to ? periodLabel('custom', props.from, props.to) : labels.custom) : labels[props.value]

  return (
    <div className="filter-root period-menu" ref={rootRef}>
      <Button
        ref={triggerRef}
        variant="secondary"
        className="period-button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        {label}
        <svg className="period-caret" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Button>
      {open ? (
        <>
          <div className="filter-backdrop" onClick={close} aria-hidden="true" />
          <div className="filter-panel period-panel" role="menu" aria-label="Periode" ref={panelRef}>
            <MenuBody {...props} onDone={close} />
          </div>
        </>
      ) : null}
    </div>
  )
}
