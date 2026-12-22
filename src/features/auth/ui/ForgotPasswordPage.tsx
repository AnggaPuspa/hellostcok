import { useRef, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router'
import { Button } from '@/shared/ui/atoms/Button.tsx'
import { Heading } from '@/shared/ui/atoms/Heading.tsx'
import { Text } from '@/shared/ui/atoms/Text.tsx'
import { TextLink } from '@/shared/ui/atoms/TextLink.tsx'
import { TextField } from '@/shared/ui/atoms/TextField.tsx'
import { Alert } from '@/shared/ui/molecules/Alert.tsx'
import { homePathFor } from '@/shared/ui/layout/nav.ts'
import { forgotPassword, getSession } from '../model/session.ts'
import { AuthLayout } from './AuthLayout.tsx'
import { Logo } from './Logo.tsx'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const locked = useRef(false)

  const existing = getSession()
  if (existing) return <Navigate to={homePathFor(existing.role)} replace />

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (locked.current) return
    locked.current = true
    setSubmitting(true)
    setError('')
    setFieldError('')
    const result = await forgotPassword(email.trim())
    locked.current = false
    setSubmitting(false)
    if (result.ok) {
      setSent(true)
      return
    }
    if (result.kind === 'field') setFieldError(result.message)
    else setError(result.message)
  }

  return (
    <AuthLayout>
      <div className="auth-welcome">
        <Logo />
        <div className="auth-intro">
          <Heading>Lupa kata sandi</Heading>
          <Text>Masukkan email akun Anda. Kami kirim tautan untuk membuat kata sandi baru.</Text>
        </div>
      </div>
      {sent ? (
        <div className="auth-form">
          <Alert title="Jika email terdaftar, tautan reset sudah dikirim." />
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit}>
          {error ? <Alert title={error} /> : null}
          <TextField
            size="lg"
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="nama@email.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            invalid={fieldError !== ''}
            hint={fieldError || undefined}
            required
          />
          <Button type="submit" size="lg" block disabled={submitting}>
            Kirim tautan reset
          </Button>
        </form>
      )}
      <Text className="auth-switch">
        Ingat kata sandi? <TextLink to="/login">Masuk</TextLink>
      </Text>
    </AuthLayout>
  )
}
