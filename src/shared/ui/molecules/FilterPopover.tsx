import { useState, type ReactNode } from 'react'
import { usePopover } from '@/shared/lib/usePopover.ts'
import { Button } from '../atoms/Button.tsx'

type Values = Record<string, string>

type FilterPopoverProps<T extends Values> = {
  /** Applied values, one key per URL parameter. */
  values: T
  /** Number of active filters, shown as a badge on the button. */
  count: number
  onApply: (next: T) => void
  /** Return false to block Terapkan, for example while a custom period is incomplete. */
  isValid?: (draft: T) => boolean
  children: (draft: T, set: (patch: Partial<T>) => void) => ReactNode
}

function FilterIcon() {
  return (
    <svg className="filter-icon" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M2 3.5h12M4.5 8h7M6.5 12.5h3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

type PanelProps<T extends Values> = Omit<FilterPopoverProps<T>, 'count'> & { onDone: () => void }

/** Mounted only while open, so the draft always starts from the applied values. */
function FilterPanel<T extends Values>({ values, onApply, isValid, children, onDone }: PanelProps<T>) {
  const [draft, setDraft] = useState<T>(values)
  const valid = isValid ? isValid(draft) : true

  function apply(next: T) {
    onApply(next)
    onDone()
  }

  function clear() {
    const empty = Object.fromEntries(Object.keys(values).map((key) => [key, ''])) as T
    apply(empty)
  }

  return (
    <>
      <div className="filter-fields">{children(draft, (patch) => setDraft((current) => ({ ...current, ...patch })))}</div>
      <div className="filter-footer">
        <Button variant="secondary" onClick={clear}>
          Reset
        </Button>
        <Button disabled={!valid} onClick={() => apply(draft)}>
          Terapkan
        </Button>
      </div>
    </>
  )
}

export function FilterPopover<T extends Values>({ count, ...panel }: FilterPopoverProps<T>) {
  const { open, setOpen, close, rootRef, triggerRef, panelRef } = usePopover()

  return (
    <div className="filter-root" ref={rootRef}>
      <Button
        ref={triggerRef}
        variant="secondary"
        className={count > 0 ? 'filter-button is-active' : 'filter-button'}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <FilterIcon />
        Filter
        {count > 0 ? <span className="filter-badge" aria-label={`${count} filter aktif`}>{count}</span> : null}
      </Button>
      {open ? (
        <>
          <div className="filter-backdrop" onClick={close} aria-hidden="true" />
          <div className="filter-panel" role="dialog" aria-label="Filter" ref={panelRef}>
            <FilterPanel {...panel} onDone={close} />
          </div>
        </>
      ) : null}
    </div>
  )
}
