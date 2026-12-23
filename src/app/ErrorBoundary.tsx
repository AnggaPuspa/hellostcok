import { Component, type ReactNode } from 'react'

type Props = { children: ReactNode }
type State = { failed: boolean }

/**
 * Last-resort guard for the whole app: a render-time throw (for
 * example a corrupt stored session) must show a recoverable screen
 * instead of a blank white page on every refresh.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.error('Render error tertangkap ErrorBoundary:', error)
  }

  private reload = () => {
    window.location.reload()
  }

  private clearSessionAndReload = () => {
    localStorage.removeItem('hello-stock-session')
    localStorage.removeItem('hello-stock-token')
    window.location.assign('/')
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <main style={{ padding: '3rem 1.5rem', textAlign: 'center', fontFamily: 'system-ui, sans-serif' }}>
        <h1 style={{ fontSize: '1.25rem' }}>Terjadi kesalahan</h1>
        <p>Data tersimpan di browser mungkin sudah tidak cocok dengan versi aplikasi.</p>
        <p style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button type="button" onClick={this.reload}>
            Muat ulang
          </button>
          <button type="button" onClick={this.clearSessionAndReload}>
            Bersihkan sesi &amp; muat ulang
          </button>
        </p>
      </main>
    )
  }
}
