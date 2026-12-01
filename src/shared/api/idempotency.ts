export function idempotencyHeaders(): HeadersInit {
  return { 'Idempotency-Key': crypto.randomUUID() }
}