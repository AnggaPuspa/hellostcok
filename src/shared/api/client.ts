import { resolveApiUrl } from '@/shared/api/config.ts'
import { clearAccessToken, getAccessToken } from '@/shared/api/token.ts'

export class ApiError extends Error {
  status: number
  code: string | null
  fields: Record<string, string[]>

  constructor(
    message: string,
    status: number,
    code: string | null = null,
    fields: Record<string, string[]> = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

type ErrorEnvelope = {
  error?: { code?: string; message?: string; fields?: Record<string, string[]> }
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

function errorFields(payload: unknown): Record<string, string[]> {
  if (!payload || typeof payload !== 'object') return {}
  const fields = (payload as ErrorEnvelope).error?.fields
  if (!fields || typeof fields !== 'object') return {}
  return fields
}

function isAuthEntryPath(path: string) {
  const pathname = path.split('?')[0]
  return pathname === '/auth/login' || pathname === '/auth/register'
}

function handleUnauthorized(response: Response, path: string) {
  if (response.status !== 401 || isAuthEntryPath(path)) return
  clearAccessToken()
  localStorage.removeItem('hello-stock-session')
  if (window.location.pathname !== '/login') {
    window.location.assign('/login')
  }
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

  handleUnauthorized(response, path)

  if (response.status === 204) {
    return undefined as T
  }

  const payload = (await response.json().catch(() => null)) as T | ErrorEnvelope | null

  if (!response.ok) {
    throw new ApiError(errorMessage(payload, 'Request gagal'), response.status, errorCode(payload), errorFields(payload))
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
  handleUnauthorized(response, path)
  if (!response.ok) {
    const payload = await response.json().catch(() => null)
    throw new ApiError(errorMessage(payload, 'Request gagal'), response.status, errorCode(payload), errorFields(payload))
  }
  return response.blob()
}