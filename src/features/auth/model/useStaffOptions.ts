import { useEffect, useState } from 'react'
import { getSession, listAccounts } from './session.ts'

/** Staff filter choices. Only admins may list users, everyone else gets none. */
export function useStaffOptions() {
  const [options, setOptions] = useState<Array<{ id: string; name: string }>>([])
  const isAdmin = getSession()?.role === 'admin'

  useEffect(() => {
    if (!isAdmin) return
    let active = true
    listAccounts()
      .then((accounts) => {
        if (active) setOptions(accounts.map((account) => ({ id: account.id, name: account.name })))
      })
      .catch(() => {
        if (active) setOptions([])
      })
    return () => {
      active = false
    }
  }, [isAdmin])

  return options
}
