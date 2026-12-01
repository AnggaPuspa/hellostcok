import { ApiError, api } from '@/shared/api/client.ts'
import { fetchAllPages } from '@/shared/api/pagination.ts'
import { sessionFromAuth, type AuthTokenPayload } from '@/shared/api/mappers.ts'
import { clearAccessToken, setAccessToken } from '@/shared/api/token.ts'

export type Role = 'admin' | 'pemilik' | 'petugas'

export type Session = {
  name: string
  email: string
  role: Role
}

export type AccountView = Session & {
  id: string
  active: boolean
  createdAt: string
}

export type CreatedAccount = {
  account: AccountView
  password: string
}

export type DemoAccount = {
  role: Role
  name: string
}

const sessionKey = 'hello-stock-session'
const rememberKey = 'hello-stock-remember'

type UserItem = {
  id: string
  name: string
  email: string
  role: Role
  is_active: boolean
  created_at: number
}

function saveSession(session: Session) {
  localStorage.setItem(sessionKey, JSON.stringify(session))
  return session
}

export function getSession() {
  const raw = localStorage.getItem(sessionKey)
  if (!raw) return null
  return JSON.parse(raw) as Session
}

export function logout() {
  const token = localStorage.getItem('hello-stock-token')
  if (token) {
    void api('/auth/logout', { method: 'POST' }).catch(() => null)
  }
  clearAccessToken()
  localStorage.removeItem(sessionKey)
}

export function rememberedEmail() {
  return localStorage.getItem(rememberKey) ?? ''
}

export function rememberEmail(email: string) {
  localStorage.setItem(rememberKey, email)
}

export async function login(email: string, password: string) {
  try {
    const result = await api<AuthTokenPayload>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
    setAccessToken(result.token)
    return saveSession(sessionFromAuth(result))
  } catch {
    return null
  }
}

export async function loginAs(_role: Role) {
  return null
}

export async function register(input: {
  name: string
  email: string
  password: string
  storeName?: string
  timezone?: string
}) {
  try {
    const result = await api<AuthTokenPayload>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        store_name: input.storeName?.trim() || 'Toko Hello Stock',
        timezone: input.timezone ?? 'Asia/Jakarta',
        name: input.name,
        email: input.email,
        password: input.password,
      }),
    })
    setAccessToken(result.token)
    saveSession(sessionFromAuth(result))
    return null
  } catch (error) {
    return error instanceof ApiError ? error.message : 'Daftar gagal.'
  }
}

export function getDemos() {
  return Promise.resolve<DemoAccount[]>([])
}

function toAccountView(user: UserItem): AccountView {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    active: user.is_active,
    createdAt: new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(user.created_at)),
  }
}

export async function listAccounts() {
  const users = await fetchAllPages<UserItem>('/users')
  return users.map(toAccountView)
}

export async function createAccount(input: { name: string; email: string; role: Role; active: boolean }) {
  const created = await api<{ data: UserItem; temporary_password: string }>('/users', {
    method: 'POST',
    body: JSON.stringify({ name: input.name, email: input.email, role: input.role }),
  })
  if (!input.active) {
    await api(`/users/${created.data.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: false }),
    })
    created.data.is_active = false
  }
  return {
    account: toAccountView(created.data),
    password: created.temporary_password,
  }
}

export async function resetAccountPassword(userId: string) {
  const result = await api<{ data: UserItem; temporary_password: string }>(`/users/${userId}/reset-password`, {
    method: 'POST',
  })
  return {
    account: toAccountView(result.data),
    password: result.temporary_password,
  }
}

export async function setAccountActive(userId: string, active: boolean) {
  const current = getSession()
  const updated = await api<{ data: UserItem }>(`/users/${userId}`, {
    method: 'PATCH',
    body: JSON.stringify({ is_active: active }),
  })
  if (
    current &&
    updated.data.email.toLowerCase() === current.email.toLowerCase() &&
    !active
  ) {
    return null
  }
  return toAccountView(updated.data)
}