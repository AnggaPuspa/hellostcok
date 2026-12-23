import type { ReactNode } from 'react'
import { Heading } from '../atoms/Heading.tsx'

type CardProps = {
  title?: ReactNode
  /** Buttons shown on the right of the title row (for example Filter, Ekspor CSV and the primary action). */
  actions?: ReactNode
  children: ReactNode
  className?: string
}

export function Card({ title, actions, children, className = '' }: CardProps) {
  return (
    <section className={`hs-card ${className}`.trim()}>
      {title && actions ? (
        <div className="hs-card-head">
          <Heading level={3}>{title}</Heading>
          <div className="hs-card-actions">{actions}</div>
        </div>
      ) : title ? (
        <Heading level={3}>{title}</Heading>
      ) : null}
      {title ? <div className="hs-card-rule" aria-hidden="true" /> : null}
      <div className="hs-card-body">{children}</div>
    </section>
  )
}
