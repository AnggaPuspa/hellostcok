import type { ReactNode } from 'react'
import { Button } from './Button.tsx'

type ChipProps = {
  children: ReactNode
  onRemove?: () => void
  removeLabel?: string
}

export function Chip({ children, onRemove, removeLabel = 'Hapus filter' }: ChipProps) {
  if (!onRemove) return <span className="dash-chip">{children}</span>
  return (
    <span className="dash-chip dash-chip-removable">
      {children}
      <Button variant="soft" className="dash-chip-remove" aria-label={removeLabel} onClick={onRemove}>
        ×
      </Button>
    </span>
  )
}
