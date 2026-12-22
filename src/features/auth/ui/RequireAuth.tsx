import { useEffect, useState, type ReactNode } from 'react'
import { Navigate } from 'react-router'
import { getAccessToken } from '@/shared/api/token.ts'
import { Text } from '@/shared/ui/atoms/Text.tsx'
import { getSession, restoreSession, type Session } from '../model/session.ts'

export function RequireAuth({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => getSession())
  const [restoring, setRestoring] = useState(() => !getSession() && Boolean(getAccessToken()))

  useEffect(() => {
    if (session || !getAccessToken()) return
    let active = true
    restoreSession().then((restored) => {
      if (!active) return
      setSession(restored)
      setRestoring(false)
    })
    return () => {
      active = false
    }
  }, [session])

  if (restoring) {
    return (
      <div className="dash-page">
        <Text className="product-block">Memuat sesi…</Text>
      </div>
    )
  }
  if (!session) return <Navigate to="/login" replace />
  return children
}
