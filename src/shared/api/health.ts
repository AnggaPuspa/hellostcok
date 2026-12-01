import { api } from './client.ts'

export type HealthResponse = {
  ok: boolean
  service: string
}

export async function getHealth() {
  const result = await api<{ data: { status: string; db: string } }>('/health')
  return {
    ok: result.data.status === 'ok' && result.data.db === 'ok',
    service: 'Hello Stock API',
  } satisfies HealthResponse
}