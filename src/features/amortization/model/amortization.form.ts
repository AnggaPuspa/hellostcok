import { formatRupiah } from '@/shared/lib/format.ts'
import { ApiError } from '@/shared/api/client.ts'
import { amortizationCategories, type Amortization, type AmortizationInput, type AmortizationStatus } from './amortization.types.ts'

export function categoryLabel(id: string) {
  return amortizationCategories.find((item) => item.id === id)?.label ?? id
}

export const methodLabel = 'Garis lurus'
export const maxLifeMonths = 600
export const maxNameLength = 120
export const maxNoteLength = 500
export const minReasonLength = 3
export const maxReasonLength = 300
export const lockedNote = 'Dikunci karena aset sudah berjalan. Hanya nama, kategori, dan catatan yang bisa diubah.'

export const statusLabel: Record<AmortizationStatus, string> = {
  aktif: 'Aktif',
  selesai: 'Selesai',
  dihentikan: 'Dihentikan',
}

export const statusTone: Record<AmortizationStatus, 'up' | 'down' | 'neutral'> = {
  aktif: 'up',
  selesai: 'neutral',
  dihentikan: 'down',
}

export const statusFilters = [
  { id: '', label: 'Semua status' },
  { id: 'aktif', label: 'Aktif' },
  { id: 'selesai', label: 'Selesai' },
  { id: 'dihentikan', label: 'Dihentikan' },
]

const scheduleLabels: Record<string, string> = {
  selesai: 'Sudah dibebankan',
  berjalan: 'Bulan ini',
  mendatang: 'Mendatang',
}

export function scheduleStatusLabel(status: string) {
  return scheduleLabels[status] ?? status
}

/** An asset counts as running once it has expense booked or has left the active state. */
export function hasStarted(asset: Amortization) {
  return asset.accumulated > 0 || asset.status !== 'aktif'
}

export type Draft = {
  name: string
  category: string
  acquiredOn: string
  cost: string
  residual: string
  lifeMonths: string
  note: string
}

export type DraftErrors = Partial<Record<keyof Draft, string>>

function pad(value: number) {
  return String(value).padStart(2, '0')
}

export function todayInput() {
  const now = new Date()
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function msToDayInput(ms: number) {
  const date = new Date(ms)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** `YYYY-MM-DD` to epoch ms at local midnight, or null when the value is not a real date. */
export function dayInputToMs(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return date.getTime()
}

export function emptyDraft(): Draft {
  return { name: '', category: amortizationCategories[0].id, acquiredOn: todayInput(), cost: '', residual: '0', lifeMonths: '', note: '' }
}

export function draftFromAsset(asset: Amortization): Draft {
  return {
    name: asset.name,
    category: asset.category,
    acquiredOn: msToDayInput(asset.acquiredAt),
    cost: String(asset.cost),
    residual: String(asset.residual),
    lifeMonths: String(asset.lifeMonths),
    note: asset.note,
  }
}

/** Whole non-negative rupiah, or null when the text is not plain digits. */
export function parseAmount(text: string) {
  const value = text.trim()
  if (!/^\d{1,15}$/.test(value)) return null
  return Number(value)
}

export function parseMonths(text: string) {
  const value = text.trim()
  if (!/^\d{1,4}$/.test(value)) return null
  return Number(value)
}

export function validateDraft(draft: Draft): DraftErrors {
  const errors: DraftErrors = {}
  if (!draft.name.trim()) errors.name = 'Nama aset wajib diisi.'
  else if (draft.name.trim().length > maxNameLength) errors.name = `Nama aset maksimal ${maxNameLength} karakter.`
  if (!amortizationCategories.some((item) => item.id === draft.category)) errors.category = 'Pilih kategori.'
  if (draft.note.trim().length > maxNoteLength) errors.note = `Catatan maksimal ${maxNoteLength} karakter.`
  if (dayInputToMs(draft.acquiredOn) === null) errors.acquiredOn = 'Tanggal perolehan wajib diisi.'

  const cost = parseAmount(draft.cost)
  if (cost === null) errors.cost = 'Biaya perolehan harus berupa angka 0 atau lebih.'

  const residual = parseAmount(draft.residual)
  if (residual === null) errors.residual = 'Nilai residu harus berupa angka 0 atau lebih.'
  else if (cost !== null && residual > cost) errors.residual = 'Nilai residu tidak boleh melebihi biaya perolehan.'

  const life = parseMonths(draft.lifeMonths)
  if (life === null || life < 1 || life > maxLifeMonths) errors.lifeMonths = `Umur ekonomis harus 1 sampai ${maxLifeMonths} bulan.`
  return errors
}

export function toInput(draft: Draft): AmortizationInput | null {
  const acquiredAt = dayInputToMs(draft.acquiredOn)
  const cost = parseAmount(draft.cost)
  const residual = parseAmount(draft.residual)
  const lifeMonths = parseMonths(draft.lifeMonths)
  if (acquiredAt === null || cost === null || residual === null || lifeMonths === null) return null
  return { name: draft.name.trim(), category: draft.category, acquiredAt, cost, residual, lifeMonths, note: draft.note.trim() }
}

export function formatDay(ms: number) {
  if (!Number.isFinite(ms)) return '-'
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(ms))
}

/** `2027-03` to `Mar 2027`. */
export function formatPeriod(period: string) {
  const match = period.match(/^(\d{4})-(\d{2})$/)
  if (!match) return period
  return new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric' }).format(new Date(Number(match[1]), Number(match[2]) - 1, 1))
}

export type Preview = { text: string }

/** Live summary under the form, for example "Amortisasi per bulan: Rp1.000.000 · selesai 12 bulan sampai Des 2027". */
export function previewFor(draft: Draft, errors: DraftErrors): Preview | null {
  if (errors.cost || errors.residual || errors.lifeMonths || errors.acquiredOn) return null
  const cost = parseAmount(draft.cost)
  const residual = parseAmount(draft.residual)
  const life = parseMonths(draft.lifeMonths)
  const start = dayInputToMs(draft.acquiredOn)
  if (cost === null || residual === null || life === null || start === null) return null
  const total = cost - residual
  const monthly = Math.floor(total / life)
  const remainder = total - monthly * life
  const first = new Date(start)
  const last = new Date(first.getFullYear(), first.getMonth() + life - 1, 1)
  const end = new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric' }).format(last)
  const rest = remainder > 0 ? ' (bulan terakhir menyerap sisa)' : ''
  return { text: `Amortisasi per bulan: ${formatRupiah(monthly)}${rest} · selesai ${life} bulan sampai ${end}` }
}

/** Map API field errors (snake_case) onto draft fields. */
export function serverErrors(error: unknown): DraftErrors {
  if (!(error instanceof ApiError) || !error.fields) return {}
  const map: Record<string, keyof Draft> = {
    name: 'name',
    category: 'category',
    acquisition_date: 'acquiredOn',
    cost: 'cost',
    residual_value: 'residual',
    useful_life_months: 'lifeMonths',
    note: 'note',
  }
  const errors: DraftErrors = {}
  for (const [field, value] of Object.entries(error.fields)) {
    const target = map[field]
    const text = Array.isArray(value) ? value[0] : value
    if (target && text) errors[target] = text.startsWith('validation.') ? 'Data tidak valid.' : text
  }
  return errors
}

export const deleteBlockedBody = 'Aset ini sudah berjalan, jadi tidak bisa dihapus.'
export const deleteBlockedNote = 'Gunakan Hentikan bila aset sudah tidak dipakai. Riwayat amortisasi sampai tanggal berhenti tetap tersimpan.'
