import { ApiError, api } from '@/shared/api/client.ts'
import { fetchAllPages } from '@/shared/api/pagination.ts'
import { sessionFromAuth, type AuthTokenPayload } from '@/shared/api/mappers.ts'
import { clearAccessToken, logoutEvent, sessionKey, setAccessToken } from '@/shared/api/token.ts'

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

export { logoutEvent }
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
  try {
    const parsed = JSON.parse(raw) as Session
    if (!parsed || typeof parsed !== 'object' || typeof parsed.email !== 'string' || typeof parsed.role !== 'string') {
      throw new Error('Bentuk sesi tidak valid')
    }
    return parsed
  } catch {
    // A corrupt or legacy-format stored session must degrade to
    // "logged out", never crash render (and white-screen) on refresh.
    localStorage.removeItem(sessionKey)
    return null
  }
}

export function logout() {
  const token = localStorage.getItem('hello-stock-token')
  if (token) {
    void api('/auth/logout', { method: 'POST' }).catch(() => null)
  }
  clearAccessToken()
  localStorage.removeItem(sessionKey)
  window.dispatchEvent(new Event(logoutEvent))
}

export function rememberedEmail() {
  return localStorage.getItem(rememberKey) ?? ''
}

export function rememberEmail(email: string) {
  localStorage.setItem(rememberKey, email)
}

export type LoginResult = { ok: true; session: Session } | { ok: false; message: string }

export const serverTroubleMessage = 'Server sedang bermasalah. Coba lagi sebentar lagi.'
export const tooManyAttemptsMessage = 'Terlalu banyak percobaan masuk. Tunggu sekitar satu menit lalu coba lagi.'

export async function login(email: string, password: string): Promise<LoginResult> {
  try {
    const result = await api<AuthTokenPayload>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
    setAccessToken(result.token)
    return { ok: true, session: saveSession(sessionFromAuth(result)) }
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) return { ok: false, message: 'Email atau kata sandi tidak cocok.' }
      if (error.status === 429) return { ok: false, message: tooManyAttemptsMessage }
      if (error.status < 500) return { ok: false, message: error.message }
    }
    return { ok: false, message: serverTroubleMessage }
  }
}

export type PasswordResult =
  | { ok: true }
  | { ok: false; message: string; kind: 'field' | 'token' | 'general' }

export const resetLinkInvalidMessage = 'Tautan reset tidak valid atau sudah kedaluwarsa. Minta tautan baru.'

function firstField(error: ApiError, name: string) {
  const value = error.fields?.[name]
  const text = Array.isArray(value) ? value[0] : value
  if (!text) return null
  return text.startsWith('validation.') ? 'Data tidak valid.' : text
}

function passwordFailure(error: unknown, fieldName: string): PasswordResult {
  if (error instanceof ApiError) {
    if (error.status === 429) {
      return { ok: false, kind: 'general', message: 'Terlalu banyak percobaan. Tunggu sekitar satu menit lalu coba lagi.' }
    }
    if (error.status === 422) {
      if (error.code === 'TOKEN_INVALID_OR_EXPIRED') return { ok: false, kind: 'token', message: resetLinkInvalidMessage }
      if (fieldName === 'token') {
        const tokenDetail = firstField(error, 'token')
        if (tokenDetail && tokenDetail !== 'Data tidak valid.') {
          return { ok: false, kind: 'token', message: resetLinkInvalidMessage }
        }
      }
      const detail = firstField(error, fieldName) ?? firstField(error, 'password')
      return { ok: false, kind: 'field', message: detail ?? error.message }
    }
    if (error.status < 500) return { ok: false, kind: 'general', message: error.message }
  }
  return { ok: false, kind: 'general', message: serverTroubleMessage }
}

export async function forgotPassword(email: string): Promise<PasswordResult> {
  try {
    await api('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) })
    return { ok: true }
  } catch (error) {
    return passwordFailure(error, 'email')
  }
}

export async function resetPassword(token: string, password: string): Promise<PasswordResult> {
  try {
    await api('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) })
    return { ok: true }
  } catch (error) {
    return passwordFailure(error, 'token')
  }
}

export type RegisterResult = { ok: true } | { ok: false; message: string; field: 'email' | null }

let registering: Promise<RegisterResult> | null = null

/** One request at a time: a second call while one is in flight shares its result. */
export function register(input: {
  name: string
  email: string
  password: string
  storeName?: string
  timezone?: string
}) {
  registering ??= submitRegister(input).finally(() => {
    registering = null
  })
  return registering
}

async function submitRegister(input: {
  name: string
  email: string
  password: string
  storeName?: string
  timezone?: string
}): Promise<RegisterResult> {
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
    return { ok: true }
  } catch (error) {
    if (error instanceof ApiError && error.code === 'EMAIL_TAKEN') {
      return { ok: false, message: 'Email ini sudah terdaftar. Masuk atau gunakan email lain.', field: 'email' }
    }
    if (error instanceof ApiError && error.status < 500) {
      return { ok: false, message: error.message, field: null }
    }
    return { ok: false, message: 'Server sedang bermasalah. Coba lagi sebentar lagi.', field: null }
  }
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