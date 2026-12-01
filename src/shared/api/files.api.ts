import { api } from '@/shared/api/client.ts'

type PresignPayload = {
  file_id: string
  upload_url: string
  method: 'PUT' | 'POST'
  upload_headers: Record<string, string> | null
  upload_fields: Record<string, string> | null
}

export async function uploadFile(
  file: File,
  purpose: 'qc_photo' | 'product_photo' = 'qc_photo',
): Promise<string> {
  const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
  const presign = await api<{ data: PresignPayload }>('/files/presign', {
    method: 'POST',
    body: JSON.stringify({
      purpose,
      file_name: file.name,
      mime,
      size_bytes: file.size,
    }),
  })

  const { file_id, upload_url, method, upload_headers, upload_fields } = presign.data

  if (method === 'PUT') {
    const headers: HeadersInit = { ...(upload_headers ?? {}), 'Content-Type': mime }
    const upload = await fetch(upload_url, { method: 'PUT', headers, body: file })
    if (!upload.ok) throw new Error('Unggah berkas gagal')
  } else {
    const form = new FormData()
    if (upload_fields) {
      for (const [key, value] of Object.entries(upload_fields)) {
        form.append(key, value)
      }
    }
    form.append('file', file)
    const upload = await fetch(upload_url, { method: 'POST', body: form })
    if (!upload.ok) throw new Error('Unggah berkas gagal')
  }

  await api(`/files/${file_id}/confirm`, { method: 'POST' })
  return file_id
}