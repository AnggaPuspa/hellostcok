import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from '../atoms/Button.tsx'
import { Card } from '../molecules/Card.tsx'
import { EmptyState } from '../molecules/EmptyState.tsx'

type Props = {
  /** Changing this value (for example the current path) clears a shown error. */
  resetKey: string
  children: ReactNode
}

type State = { hasError: boolean; key: string }

/**
 * Keeps one broken page from blanking the whole app: the sidebar stays usable and the
 * error clears as soon as the user opens another page.
 */
export class PageErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, key: this.props.resetKey }

  static getDerivedStateFromError(): Partial<State> {
    return { hasError: true }
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.resetKey === state.key ? null : { hasError: false, key: props.resetKey }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Halaman gagal ditampilkan', error, info.componentStack)
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <section className="dash-page">
        <Card title="Halaman gagal ditampilkan">
          <EmptyState
            title="Terjadi kesalahan pada halaman ini."
            body="Data tidak hilang. Muat ulang halaman, atau buka menu lain dari sidebar."
            action={<Button onClick={() => window.location.reload()}>Muat ulang</Button>}
          />
        </Card>
      </section>
    )
  }
}
