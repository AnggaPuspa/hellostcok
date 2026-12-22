import { useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import arrow from '@/assets/auth/arrow-right.svg'
import { Button } from '@/shared/ui/atoms/Button.tsx'
import { Heading } from '@/shared/ui/atoms/Heading.tsx'
import { Text } from '@/shared/ui/atoms/Text.tsx'
import { TextLink } from '@/shared/ui/atoms/TextLink.tsx'
import { Alert } from '@/shared/ui/molecules/Alert.tsx'
import {
  newPasswordProblem,
  resetPasswordError,
  resetSuccessMessage,
  type AuthErrorView,
} from '../model/auth.form.ts'
import { clearLocalSession, resetPassword } from '../model/session.ts'
import { AuthLayout } from './AuthLayout.tsx'
import { Logo } from './Logo.tsx'
import { PasswordField } from './PasswordField.tsx'

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<AuthErrorView | null>(null)
  const [done, setDone] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const submitLock = useRef(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitLock.current) return
    setError(null)
    if (!token) {
      setError({
        title: 'Tautan reset tidak valid atau sudah kedaluwarsa.',
        body: 'Minta tautan reset baru untuk melanjutkan.',
        tokenInvalid: true,
      })
      return
    }
    const problem = newPasswordProblem(password, confirm)
    if (problem) {
      setError({ title: 'Kata sandi belum valid.', body: problem })
      return
    }
    submitLock.current = true
    setSubmitting(true)
    try {
      await resetPassword(token, password)
      clearLocalSession()
      setPassword('')
      setConfirm('')
      setDone(true)
    } catch (err: unknown) {
      setError(resetPasswordError(err))
    } finally {
      submitLock.current = false
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <div className="auth-welcome">
        <Logo />
        <div className="auth-intro">
          <Heading>{done ? 'Kata sandi diperbarui' : 'Reset kata sandi'}</Heading>
          <Text>
            {done
              ? 'Akun Anda sekarang memakai kata sandi baru.'
              : 'Buat kata sandi baru untuk akun Anda.'}
          </Text>
        </div>
      </div>
      {done ? (
        <>
          <Text className="auth-notice">{resetSuccessMessage}</Text>
          <div className="auth-form">
            <Button type="button" size="lg" block onClick={() => navigate('/login')}>
              Masuk
              <img src={arrow} alt="" width="21.5238" height="21.5238" />
            </Button>
          </div>
        </>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit}>
          {error ? <Alert title={error.title}>{error.body}</Alert> : null}
          {!token && !error ? (
            <Alert title="Tautan reset tidak valid atau sudah kedaluwarsa.">
              Minta tautan reset baru untuk melanjutkan.
            </Alert>
          ) : null}
          {!token ? (
            <Button type="button" size="lg" block onClick={() => navigate('/lupa-password')}>
              Minta tautan reset baru
            </Button>
          ) : (
            <>
              <PasswordField
                label="Kata sandi baru"
                name="password"
                autoComplete="new-password"
                value={password}
                onChange={setPassword}
              />
              <PasswordField
                label="Konfirmasi kata sandi baru"
                name="confirm"
                autoComplete="new-password"
                value={confirm}
                onChange={setConfirm}
              />
              <Button type="submit" size="lg" block disabled={submitting} aria-busy={submitting}>
                {submitting ? 'Menyimpan…' : 'Simpan kata sandi baru'}
                {submitting ? null : <img src={arrow} alt="" width="21.5238" height="21.5238" />}
              </Button>
            </>
          )}
        </form>
      )}
      {error?.tokenInvalid && token ? (
        <Text className="auth-switch">
          <TextLink to="/lupa-password">Minta tautan reset baru</TextLink>
        </Text>
      ) : null}
      <Text className="auth-switch">
        {done ? 'Sudah bisa masuk?' : 'Ingat kata sandi?'} <TextLink to="/login">Masuk</TextLink>
      </Text>
    </AuthLayout>
  )
}
