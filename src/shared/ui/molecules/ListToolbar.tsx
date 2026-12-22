import type { ReactNode } from 'react'

type ListToolbarProps = {
  search?: ReactNode
  filter?: ReactNode
  secondary?: ReactNode
  primary?: ReactNode
}

/** One row above a table: search on the left, Filter then secondary then primary action on the right. */
export function ListToolbar({ search, filter, secondary, primary }: ListToolbarProps) {
  return (
    <div className="list-toolbar">
      <div className="list-toolbar-search">{search}</div>
      <div className="list-toolbar-actions">
        {filter}
        {secondary}
        {primary}
      </div>
    </div>
  )
}
