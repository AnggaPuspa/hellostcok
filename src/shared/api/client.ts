import { resolveApiUrl } from '@/shared/api/config.ts'
import { clearAccessToken, getAccessToken, logoutEvent, sessionKey } from '@/shared/api/token.ts'

export class ApiError extends Error {
  status: number
  code: string | null
  fields: Record<string, string[] | string> | null
  details: unknown

  constructor(
    message: string,
    status: number,
    code: string | null = null,
    fields: Record<string, string[] | string> | null = null,
    details: unknown = null,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
    this.details = details
  }
}

const publicAuthPaths = ['/auth/login', '/auth/register', '/auth/forgot-password', '/auth/reset-password']

function handleUnauthorized(path: string) {
  if (publicAuthPaths.some((item) => path === item || path.startsWith(`${item}?`))) return
  clearAccessToken()
  localStorage.removeItem(sessionKey)
  window.dispatchEvent(new Event(logoutEvent))
  if (window.location.pathname !== '/login') window.location.assign('/login')
}

function toApiError(response: Response, payload: unknown, path: string) {
  if (response.status === 401) handleUnauthorized(path)
  const body = payload && typeof payload === 'object' ? (payload as ErrorEnvelope).error : undefined
  return new ApiError(
    errorMessage(payload, 'Request gagal'),
    response.status,
    errorCode(payload),
    body?.fields ?? null,
    body?.details ?? null,
  )
}

type ErrorEnvelope = {
  error?: { code?: string; message?: string; fields?: Record<string, string[] | string>; details?: unknown }
  message?: string
}

function errorMessage(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== 'object') return fallback
  const body = payload as ErrorEnvelope
  if (body.error?.message) return body.error.message
  if (body.message) return body.message
  return fallback
}

function errorCode(payload: unknown) {
  if (!payload || typeof payload !== 'object') return null
  return (payload as ErrorEnvelope).error?.code ?? null
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAccessToken()
  const headers = new Headers(init?.headers)
  headers.set('Accept', 'application/json')
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(resolveApiUrl(path), { ...init, headers })

  if (response.status === 204) {
    return undefined as T
  }

  const payload = (await response.json().catch(() => null)) as T | ErrorEnvelope | null

  if (!response.ok) {
    throw toApiError(response, payload, path)
  }

  return payload as T
}

export async function apiBlob(path: string, init?: RequestInit) {
  const token = getAccessToken()
  const headers = new Headers(init?.headers)
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(resolveApiUrl(path), { ...init, headers })
  if (!response.ok) {
    const payload = await response.json().catch(() => null)
    throw toApiError(response, payload, path)
  }
  return response.blob()
}