import type { ReactNode } from 'react'
import { Heading } from '../atoms/Heading.tsx'
import { Text } from '../atoms/Text.tsx'

type EmptyStateProps = {
  title: string
  body?: string
  action?: ReactNode
}

export function EmptyState({ title, body, action }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <Heading level={3}>{title}</Heading>
      {body ? <Text className="empty-state-body">{body}</Text> : null}
      {action}
    </div>
  )
}
