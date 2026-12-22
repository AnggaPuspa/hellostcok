import { useRef, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '@/shared/ui/atoms/Button.tsx'
import { Heading } from '@/shared/ui/atoms/Heading.tsx'
import { Text } from '@/shared/ui/atoms/Text.tsx'
import { TextLink } from '@/shared/ui/atoms/TextLink.tsx'
import { Alert } from '@/shared/ui/molecules/Alert.tsx'
import { resetLinkInvalidMessage, resetPassword } from '../model/session.ts'
import { AuthLayout } from './AuthLayout.tsx'
import { Logo } from './Logo.tsx'
import { PasswordField } from './PasswordField.tsx'

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [tokenInvalid, setTokenInvalid] = useState(token === '')
  const [done, setDone] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const locked = useRef(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (locked.current) return
    setError('')
    if (password.length < 8) {
      setError('Kata sandi minimal 8 karakter.')
      return
    }
    if (password !== confirm) {
      setError('Kata sandi tidak sama.')
      return
    }
    locked.current = true
    setSubmitting(true)
    const result = await resetPassword(token, password)
    locked.current = false
    setSubmitting(false)
    if (result.ok) {
      setDone(true)
      return
    }
    if (result.kind === 'token') setTokenInvalid(true)
    else setError(result.message)
  }

  let body
  if (done) {
    body = (
      <div className="auth-form">
        <Alert title="Kata sandi berhasil diubah.">
          Silakan <TextLink to="/login">masuk</TextLink> dengan kata sandi baru.
        </Alert>
      </div>
    )
  } else if (tokenInvalid) {
    body = (
      <div className="auth-form">
        <Alert title={resetLinkInvalidMessage}>
          <TextLink to="/lupa-password">Minta tautan baru</TextLink>
        </Alert>
      </div>
    )
  } else {
    body = (
      <form className="auth-form" onSubmit={handleSubmit}>
        {error ? <Alert title={error} /> : null}
        <PasswordField label="Kata sandi baru" name="password" autoComplete="new-password" value={password} onChange={setPassword} />
        <PasswordField label="Ulangi kata sandi baru" name="confirm" autoComplete="new-password" value={confirm} onChange={setConfirm} />
        <Button type="submit" size="lg" block disabled={submitting}>
          Simpan kata sandi
        </Button>
      </form>
    )
  }

  return (
    <AuthLayout>
      <div className="auth-welcome">
        <Logo />
        <div className="auth-intro">
          <Heading>Atur kata sandi baru</Heading>
          <Text>Buat kata sandi baru minimal 8 karakter.</Text>
        </div>
      </div>
      {body}
      <Text className="auth-switch">
        <TextLink to="/login">Kembali ke halaman masuk</TextLink>
      </Text>
    </AuthLayout>
  )
}
