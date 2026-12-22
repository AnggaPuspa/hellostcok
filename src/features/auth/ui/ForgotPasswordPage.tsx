import { useRef, useState, type FormEvent } from 'react'
import arrow from '@/assets/auth/arrow-right.svg'
import { Button } from '@/shared/ui/atoms/Button.tsx'
import { Heading } from '@/shared/ui/atoms/Heading.tsx'
import { Text } from '@/shared/ui/atoms/Text.tsx'
import { TextLink } from '@/shared/ui/atoms/TextLink.tsx'
import { TextField } from '@/shared/ui/atoms/TextField.tsx'
import { Alert } from '@/shared/ui/molecules/Alert.tsx'
import { forgotPasswordError, forgotSentMessage, type AuthErrorView } from '../model/auth.form.ts'
import { forgotPassword } from '../model/session.ts'
import { AuthLayout } from './AuthLayout.tsx'
import { Logo } from './Logo.tsx'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<AuthErrorView | null>(null)
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const submitLock = useRef(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitLock.current) return
    submitLock.current = true
    setError(null)
    setSent(false)
    setSubmitting(true)
    try {
      await forgotPassword(email.trim())
      setSent(true)
    } catch (err: unknown) {
      setError(forgotPasswordError(err))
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
          <Heading>Lupa kata sandi</Heading>
          <Text>Masukkan email akun Anda. Jika email terdaftar, kami kirim tautan untuk mengatur ulang kata sandi.</Text>
        </div>
      </div>
      <form className="auth-form" onSubmit={handleSubmit}>
        {error ? <Alert title={error.title}>{error.body}</Alert> : null}
        {sent ? <Text className="auth-notice">{forgotSentMessage}</Text> : null}
        <TextField
          size="lg"
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="nama@email.com"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value)
            if (sent) setSent(false)
          }}
          required
        />
        <Button type="submit" size="lg" block disabled={submitting} aria-busy={submitting}>
          {submitting ? 'Mengirim…' : 'Kirim tautan reset'}
          {submitting ? null : <img src={arrow} alt="" width="21.5238" height="21.5238" />}
        </Button>
      </form>
      <Text className="auth-switch">
        Ingat kata sandi? <TextLink to="/login">Masuk</TextLink>
      </Text>
    </AuthLayout>
  )
}
