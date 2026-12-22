import { ApiError } from '@/shared/api/client.ts'

export type AuthErrorView = {
  title: string
  body?: string
  tokenInvalid?: boolean
}

const serverUnavailable: AuthErrorView = {
  title: 'Server tidak tersedia.',
  body: 'Coba lagi beberapa saat lagi.',
}

export const forgotSentMessage = 'Jika email terdaftar, tautan reset sudah dikirim.'
export const resetSuccessMessage = 'Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru.'

export function loginError(error: unknown): AuthErrorView {
  if (!(error instanceof ApiError)) return serverUnavailable

  if (error.code === 'INVALID_CREDENTIALS' || error.status === 401) {
    return { title: 'Email atau kata sandi tidak cocok.', body: 'Coba lagi atau hubungi admin toko.' }
  }
  if (error.code === 'ACCOUNT_INACTIVE') {
    return { title: 'Akun tidak aktif.', body: error.message || 'Hubungi admin toko untuk mengaktifkan akun.' }
  }
  if (error.code === 'TOO_MANY_ATTEMPTS' || error.status === 429) {
    return { title: 'Terlalu banyak percobaan.', body: error.message || 'Tunggu 1 menit lalu coba lagi.' }
  }
  if (error.status >= 500) return serverUnavailable
  if (error.code === 'VALIDATION_FAILED') {
    return { title: 'Email atau kata sandi belum lengkap.', body: error.message }
  }
  return { title: 'Masuk gagal.', body: error.message || 'Coba lagi beberapa saat lagi.' }
}

export function forgotPasswordError(error: unknown): AuthErrorView {
  if (!(error instanceof ApiError)) return serverUnavailable

  if (error.code === 'TOO_MANY_ATTEMPTS' || error.status === 429) {
    return { title: 'Terlalu banyak permintaan.', body: error.message || 'Tunggu beberapa menit lalu coba lagi.' }
  }
  if (error.status >= 500) return serverUnavailable
  if (error.code === 'VALIDATION_FAILED') {
    const fieldMessage = error.fields.email?.[0]
    return { title: 'Email belum valid.', body: fieldMessage || error.message || 'Periksa format email.' }
  }
  return { title: 'Permintaan gagal.', body: error.message || 'Coba lagi beberapa saat lagi.' }
}

export function resetPasswordError(error: unknown): AuthErrorView {
  if (!(error instanceof ApiError)) return serverUnavailable

  if (error.code === 'TOO_MANY_ATTEMPTS' || error.status === 429) {
    return { title: 'Terlalu banyak percobaan.', body: error.message || 'Tunggu 1 menit lalu coba lagi.' }
  }
  if (error.code === 'TOKEN_INVALID_OR_EXPIRED' || Object.hasOwn(error.fields, 'token')) {
    return {
      title: 'Tautan reset tidak valid atau sudah kedaluwarsa.',
      body: 'Minta tautan reset baru untuk melanjutkan.',
      tokenInvalid: true,
    }
  }
  if (error.status >= 500) return serverUnavailable
  if (error.code === 'VALIDATION_FAILED') {
    const fieldMessage = error.fields.password?.[0]
    return { title: 'Kata sandi belum valid.', body: fieldMessage || error.message || 'Periksa kembali kata sandi baru.' }
  }
  return { title: 'Reset kata sandi gagal.', body: error.message || 'Coba lagi beberapa saat lagi.' }
}

export function newPasswordProblem(password: string, confirm: string) {
  if (password.length < 8) return 'Kata sandi minimal 8 karakter.'
  if (password.length > 72) return 'Kata sandi maksimal 72 karakter.'
  if (password !== confirm) return 'Konfirmasi kata sandi tidak sama.'
  return null
}
