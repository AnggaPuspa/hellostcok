import { useRef, useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import arrow from '@/assets/auth/arrow-right.svg'
import { Button } from '@/shared/ui/atoms/Button.tsx'
import { Heading } from '@/shared/ui/atoms/Heading.tsx'
import { Text } from '@/shared/ui/atoms/Text.tsx'
import { TextLink } from '@/shared/ui/atoms/TextLink.tsx'
import { TextField } from '@/shared/ui/atoms/TextField.tsx'
import { Alert } from '@/shared/ui/molecules/Alert.tsx'
import { useToast } from '@/shared/ui/toast/ToastProvider.tsx'
import { homePathFor } from '@/shared/ui/layout/nav.ts'
import { getSession, register, type Role } from '../model/session.ts'
import { AuthLayout } from './AuthLayout.tsx'
import { Logo } from './Logo.tsx'
import { PasswordField } from './PasswordField.tsx'

export function RegisterPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const plan = searchParams.get('plan')
  const planQuery = plan ? `?plan=${encodeURIComponent(plan)}` : ''
  const toast = useToast()
  const [storeName, setStoreName] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [timezone, setTimezone] = useState('Asia/Jakarta')
  const [error, setError] = useState<string | null>(null)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const locked = useRef(false)

  function destinationFor(role: Role) {
    if (plan && role === 'admin') return `/langganan${planQuery}`
    return homePathFor(role)
  }

  const current = getSession()
  if (current) return <Navigate to={destinationFor(current.role)} replace />

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (locked.current) return
    setError(null)
    setEmailError(null)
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
    const result = await register({ name, email, password, storeName, timezone })
    if (!result.ok) {
      locked.current = false
      setSubmitting(false)
      if (result.field === 'email') setEmailError(result.message)
      else setError(result.message)
      return
    }
    toast.success('Akun berhasil dibuat.', name)
    navigate(destinationFor(getSession()?.role ?? 'admin'))
  }

  return (
    <AuthLayout>
      <div className="auth-welcome">
        <Logo />
        <div className="auth-intro">
          <Heading>Daftar akun</Heading>
          <Text>Buat akun petugas untuk mulai mencatat stok.</Text>
        </div>
      </div>
      <form className="auth-form" onSubmit={handleSubmit}>
        {error ? <Alert title={error} /> : null}
        <TextField
          size="lg"
          label="Nama toko"
          name="store_name"
          value={storeName}
          onChange={(event) => setStoreName(event.target.value)}
          placeholder="Toko Saya"
          required
        />
        <TextField
          size="lg"
          label="Nama admin"
          name="name"
          autoComplete="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />
        <TextField
          size="lg"
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="nama@email.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          invalid={emailError !== null}
          hint={emailError}
          required
        />
        <label className="hs-field">
          <span className="hs-field-label">Zona waktu</span>
          <select
            className="hs-input hs-input-lg"
            name="timezone"
            value={timezone}
            onChange={(event) => setTimezone(event.target.value)}
          >
            <option value="Asia/Jakarta">Asia/Jakarta (WIB)</option>
            <option value="Asia/Makassar">Asia/Makassar (WITA)</option>
            <option value="Asia/Jayapura">Asia/Jayapura (WIT)</option>
          </select>
        </label>
        <PasswordField label="Kata sandi" name="password" autoComplete="new-password" value={password} onChange={setPassword} />
        <PasswordField label="Konfirmasi kata sandi" name="confirm" autoComplete="new-password" value={confirm} onChange={setConfirm} />
        <Button type="submit" size="lg" block disabled={submitting} aria-busy={submitting}>
          {submitting ? 'Mendaftarkan…' : 'Daftar'}
          {submitting ? null : <img src={arrow} alt="" width="21.5238" height="21.5238" />}
        </Button>
      </form>
      <Text className="auth-switch">
        Sudah punya akun? <TextLink to={`/login${planQuery}`}>Masuk</TextLink>
      </Text>
    </AuthLayout>
  )
}
