import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { getSession } from '@/features/auth/model/session.ts'
import { formatRupiah } from '@/shared/lib/format.ts'
import { Button } from '@/shared/ui/atoms/Button.tsx'
import { SelectField } from '@/shared/ui/atoms/SelectField.tsx'
import { Text } from '@/shared/ui/atoms/Text.tsx'
import { TextareaField } from '@/shared/ui/atoms/TextareaField.tsx'
import { TextField } from '@/shared/ui/atoms/TextField.tsx'
import { Card } from '@/shared/ui/molecules/Card.tsx'
import { EmptyState } from '@/shared/ui/molecules/EmptyState.tsx'
import { PageHeader } from '@/shared/ui/molecules/PageHeader.tsx'
import { useToast } from '@/shared/ui/toast/ToastProvider.tsx'
import { failureText } from '@/shared/ui/toast/failure.ts'
import { createAmortization, getAmortization, updateAmortization } from '../api/amortization.api.ts'
import {
  draftFromAsset,
  emptyDraft,
  hasStarted,
  lockedNote,
  maxLifeMonths,
  methodLabel,
  parseAmount,
  previewFor,
  serverErrors,
  toInput,
  validateDraft,
  type Draft,
  type DraftErrors,
} from '../model/amortization.form.ts'
import { amortizationCategories, type Amortization } from '../model/amortization.types.ts'

function stamp() {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date())
}

export function AmortizationFormPage() {
  const { id } = useParams()
  const editing = Boolean(id)
  const navigate = useNavigate()
  const toast = useToast()
  const session = getSession()
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [asset, setAsset] = useState<Amortization | null>(null)
  const [loaded, setLoaded] = useState(!editing)
  const [loadFailed, setLoadFailed] = useState(false)
  const [reload, setReload] = useState(0)
  const [touched, setTouched] = useState<Partial<Record<keyof Draft, boolean>>>({})
  const [remote, setRemote] = useState<DraftErrors>({})
  const [saving, setSaving] = useState(false)
  const lock = useRef(false)

  useEffect(() => {
    if (!id) return
    let active = true
    getAmortization(id)
      .then((result) => {
        if (!active) return
        setAsset(result)
        setDraft(draftFromAsset(result))
        setLoaded(true)
        setLoadFailed(false)
      })
      .catch((error: unknown) => {
        if (!active) return
        setLoadFailed(true)
        toast.error('Aset gagal dimuat.', failureText(error, 'Data tidak ditemukan.'))
      })
    return () => {
      active = false
    }
  }, [id, toast, reload])

  const locked = asset !== null && hasStarted(asset)
  const errors = validateDraft(draft)
  // A locked asset keeps its stored money fields, so only name and category can block saving.
  const blocking = locked ? { name: errors.name, category: errors.category } : errors
  const valid = !Object.values(blocking).some(Boolean)
  const preview = previewFor(draft, errors)

  function change(patch: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...patch }))
    setRemote((current) => {
      const next = { ...current }
      for (const key of Object.keys(patch) as (keyof Draft)[]) delete next[key]
      return next
    })
  }

  function touch(field: keyof Draft) {
    setTouched((current) => ({ ...current, [field]: true }))
  }

  function problem(field: keyof Draft) {
    return remote[field] ?? (touched[field] ? errors[field] : undefined)
  }

  function moneyHint(field: 'cost' | 'residual') {
    const shown = problem(field)
    if (shown) return shown
    const value = parseAmount(draft[field])
    return value !== null && value > 0 ? formatRupiah(value) : undefined
  }

  async function save() {
    if (lock.current) return
    setTouched({ name: true, category: true, acquiredOn: true, cost: true, residual: true, lifeMonths: true })
    const input = toInput(draft)
    if (!valid || !input) {
      toast.error('Data belum lengkap.', 'Periksa kolom yang ditandai merah.')
      return
    }
    lock.current = true
    setSaving(true)
    try {
      if (id && asset) {
        const patch = locked ? { name: input.name, category: input.category, note: input.note } : input
        await updateAmortization(id, patch)
        toast.success('Aset diperbarui.', input.name)
        navigate(`/amortisasi/${id}`)
      } else {
        const created = await createAmortization(input)
        toast.success('Aset tersimpan.', created.name)
        navigate(`/amortisasi/${created.id}`)
      }
    } catch (error: unknown) {
      setRemote(serverErrors(error))
      toast.error('Aset gagal disimpan.', failureText(error, 'Coba lagi.'))
    } finally {
      lock.current = false
      setSaving(false)
    }
  }

  if (session?.role !== 'admin') return <Navigate to="/amortisasi" replace />

  const title = editing ? 'Ubah aset' : 'Tambah aset'

  return (
    <section className="dash-page">
      <PageHeader section="Amortisasi" detail={`${stamp()} · ${session?.name ?? ''}`} />
      <Card title={title} className="product-card">
        {!loaded ? (
          loadFailed ? (
            <EmptyState
              title="Aset gagal dimuat."
              body="Periksa koneksi, lalu coba lagi."
              action={
                <Button variant="secondary" onClick={() => { setLoadFailed(false); setReload((count) => count + 1) }}>
                  Coba lagi
                </Button>
              }
            />
          ) : (
            <EmptyState title="Memuat aset..." />
          )
        ) : (
          <>
            <TextField
              label="Nama aset"
              name="amort-name"
              value={draft.name}
              invalid={Boolean(problem('name'))}
              hint={problem('name')}
              onBlur={() => touch('name')}
              onChange={(event) => change({ name: event.target.value })}
              required
            />
            <div className="product-pair">
              <SelectField label="Kategori" name="amort-category" value={draft.category} onChange={(event) => change({ category: event.target.value })}>
                {amortizationCategories.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </SelectField>
              <TextField
                label="Tanggal perolehan"
                name="amort-date"
                type="date"
                value={draft.acquiredOn}
                readOnly={locked}
                invalid={Boolean(problem('acquiredOn'))}
                hint={problem('acquiredOn') ?? (locked ? lockedNote : undefined)}
                onBlur={() => touch('acquiredOn')}
                onChange={(event) => change({ acquiredOn: event.target.value })}
              />
            </div>
            <div className="product-pair">
              <TextField
                label="Biaya perolehan (Rp)"
                name="amort-cost"
                inputMode="numeric"
                value={draft.cost}
                readOnly={locked}
                invalid={Boolean(problem('cost'))}
                hint={moneyHint('cost')}
                onBlur={() => touch('cost')}
                onChange={(event) => change({ cost: event.target.value })}
              />
              <TextField
                label="Nilai residu (Rp)"
                name="amort-residual"
                inputMode="numeric"
                value={draft.residual}
                readOnly={locked}
                invalid={Boolean(problem('residual'))}
                hint={moneyHint('residual')}
                onBlur={() => touch('residual')}
                onChange={(event) => change({ residual: event.target.value })}
              />
            </div>
            <div className="product-pair">
              <TextField
                label="Umur ekonomis (bulan)"
                name="amort-life"
                inputMode="numeric"
                value={draft.lifeMonths}
                readOnly={locked}
                placeholder={`1 sampai ${maxLifeMonths}`}
                invalid={Boolean(problem('lifeMonths'))}
                hint={problem('lifeMonths')}
                onBlur={() => touch('lifeMonths')}
                onChange={(event) => change({ lifeMonths: event.target.value })}
              />
              <SelectField label="Metode" name="amort-method" value="garis_lurus" disabled onChange={() => undefined}>
                <option value="garis_lurus">{methodLabel}</option>
              </SelectField>
            </div>
            <TextareaField
              label="Catatan (opsional)"
              name="amort-note"
              value={draft.note}
              invalid={Boolean(problem('note'))}
              hint={problem('note')}
              onChange={(event) => change({ note: event.target.value })}
            />
            {preview ? <Text className="product-block">{preview.text}</Text> : null}
            <div className="product-form-actions">
              <Button variant="secondary" onClick={() => navigate(editing && id ? `/amortisasi/${id}` : '/amortisasi')}>
                Batal
              </Button>
              <Button disabled={!valid || saving} onClick={() => void save()}>
                {saving ? 'Menyimpan...' : editing ? 'Simpan perubahan' : 'Simpan aset'}
              </Button>
            </div>
          </>
        )}
      </Card>
    </section>
  )
}
