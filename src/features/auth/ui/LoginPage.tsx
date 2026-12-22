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
import { getSession, login, rememberedEmail, rememberEmail, type Role } from '../model/session.ts'
import { AuthLayout } from './AuthLayout.tsx'
import { Logo } from './Logo.tsx'
import { PasswordField } from './PasswordField.tsx'

export function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const plan = searchParams.get('plan')
  const toast = useToast()
  const homeFor = (role: Role) =>
    plan && role === 'admin' ? `/langganan?plan=${encodeURIComponent(plan)}` : homePathFor(role)
  const [email, setEmail] = useState(rememberedEmail)
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const locked = useRef(false)

  const existing = getSession()
  if (existing) return <Navigate to={homeFor(existing.role)} replace />

  async function submit(nextEmail: string, nextPassword: string) {
    if (locked.current) return
    locked.current = true
    setSubmitting(true)
    setError('')
    try {
      const result = await login(nextEmail, nextPassword)
      if (!result.ok) {
        setError(result.message)
        toast.error(result.message)
        return
      }
      if (remember) rememberEmail(nextEmail)
      toast.success('Berhasil masuk.', result.session.name)
      navigate(homeFor(result.session.role))
    } finally {
      locked.current = false
      setSubmitting(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submit(email, password)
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
          required
        />
        <PasswordField label="Kata sandi" name="password" autoComplete="current-password" value={password} onChange={setPassword} />
        <div className="auth-row">
          <Checkbox size="lg" label="Ingat saya" name="remember" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
          <TextLink to="/lupa-password">Lupa kata sandi?</TextLink>
        </div>
        <Button type="submit" size="lg" block disabled={submitting}>
          Masuk
          <img src={arrow} alt="" width="21.5238" height="21.5238" />
        </Button>
      </form>
      <Text className="auth-helper">Hubungi admin toko jika tidak memiliki akses.</Text>
      <Text className="auth-switch">
        Belum punya akun? <TextLink to="/register">Daftar</TextLink>
      </Text>
    </AuthLayout>
  )
}
