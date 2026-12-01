const defaultProd = 'https://api.hellostcok.oneprojeck.ai.id/api/v1'

export function apiBaseUrl() {
  const raw = import.meta.env.VITE_API_BASE_URL?.trim()
  if (raw) return raw.replace(/\/$/, '')
  return import.meta.env.DEV ? '/api/v1' : defaultProd
}

export function resolveApiUrl(path: string) {
  const base = apiBaseUrl()
  const suffix = path.startsWith('/') ? path : `/${path}`
  return `${base}${suffix}`
}