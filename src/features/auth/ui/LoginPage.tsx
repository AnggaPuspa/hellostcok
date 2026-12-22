import { useRef, useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import arrow from '@/assets/auth/arrow-right.svg'
import { Button } from '@/shared/ui/atoms/Button.tsx'
import { Checkbox } from '@/shared/ui/atoms/Checkbox.tsx'
import { Heading } from '@/shared/ui/atoms/Heading.tsx'
import { Text } from '@/shared/ui/atoms/Text.tsx'
import { TextLink } from '@/shared/ui/atoms/TextLink.tsx'
import { TextField } from '@/shared/ui/atoms/TextField.tsx'
import { Alert } from '@/shared/ui/molecules/Alert.tsx'
import { useToast } from '@/shared/ui/toast/ToastProvider.tsx'
import { homePathFor } from '@/shared/ui/layout/nav.ts'
import { loginError, type AuthErrorView } from '../model/auth.form.ts'
import { getSession, login, rememberedEmail, rememberEmail, type Role } from '../model/session.ts'
import { AuthLayout } from './AuthLayout.tsx'
import { Logo } from './Logo.tsx'
import { PasswordField } from './PasswordField.tsx'

export function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const plan = searchParams.get('plan')
  const toast = useToast()
  const [email, setEmail] = useState(rememberedEmail)
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState<AuthErrorView | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const submitLock = useRef(false)

  function destinationFor(role: Role) {
    if (plan && role === 'admin') return `/langganan?plan=${encodeURIComponent(plan)}`
    return homePathFor(role)
  }

  const current = getSession()
  if (current) return <Navigate to={destinationFor(current.role)} replace />

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitLock.current) return
    submitLock.current = true
    setError(null)
    setSubmitting(true)
    try {
      const session = await login(email, password)
      if (remember) rememberEmail(email)
      toast.success('Berhasil masuk.', session.name)
      navigate(destinationFor(session.role))
    } catch (err: unknown) {
      const failure = loginError(err)
      setError(failure)
      toast.error(failure.title, failure.body)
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
          <Heading>Masuk ke akun Anda</Heading>
          <Text>Selamat datang kembali! Isi detail akun Anda untuk masuk.</Text>
        </div>
      </div>
      <form className="auth-form" onSubmit={handleSubmit}>
        {error ? <Alert title={error.title}>{error.body}</Alert> : null}
        <TextField
          size="lg"
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="nama@email.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        <PasswordField label="Kata sandi" name="password" autoComplete="current-password" value={password} onChange={setPassword} />
        <Text className="auth-forgot">
          <TextLink to="/lupa-password">Lupa kata sandi?</TextLink>
        </Text>
        <Checkbox size="lg" label="Ingat saya" name="remember" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
        <Button type="submit" size="lg" block disabled={submitting} aria-busy={submitting}>
          {submitting ? 'Masuk…' : 'Masuk'}
          {submitting ? null : <img src={arrow} alt="" width="21.5238" height="21.5238" />}
        </Button>
      </form>
      <Text className="auth-helper">Hubungi admin toko jika tidak memiliki akses.</Text>
      <Text className="auth-switch">
        Belum punya akun? <TextLink to="/register">Daftar</TextLink>
      </Text>
    </AuthLayout>
  )
}
