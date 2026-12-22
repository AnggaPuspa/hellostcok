import { Button } from '../atoms/Button.tsx'
import { Pill } from '../atoms/Pill.tsx'
import { Text } from '../atoms/Text.tsx'

type HistoryItem = {
  title: string
  delta: string
  tone: 'up' | 'down'
  time: string
  amount: string
  onOpen?: () => void
}

export function HistoryList({ items }: { items: HistoryItem[] }) {
  return (
    <ul className="dash-history">
      {items.map((item) => {
        const body = (
          <>
            <div>
              <Text className="dash-history-title">{item.title}</Text>
              <Pill tone={item.tone}>{item.delta}</Pill>
            </div>
            <div>
              <Text className="dash-history-time">{item.time}</Text>
              <Text className="dash-history-amount">{item.amount}</Text>
            </div>
          </>
        )
        return (
          <li key={`${item.title}-${item.time}`} className={item.onOpen ? 'is-link' : undefined}>
            {item.onOpen ? (
              <Button className="dash-history-open" onClick={item.onOpen}>
                {body}
              </Button>
            ) : (
              body
            )}
          </li>
        )
      })}
    </ul>
  )
}
