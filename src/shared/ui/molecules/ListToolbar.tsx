import type { ReactNode } from 'react'

type ListToolbarProps = {
  search?: ReactNode
}

/**
 * Search row above a table. The Filter, export and primary action buttons live in the
 * card title row instead (see the `actions` prop of Card).
 */
export function ListToolbar({ search }: ListToolbarProps) {
  return (
    <div className="list-toolbar">
      <div className="list-toolbar-search">{search}</div>
    </div>
  )
}
