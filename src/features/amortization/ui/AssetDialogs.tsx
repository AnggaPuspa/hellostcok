import { useRef, useState } from 'react'
import { ApiError } from '@/shared/api/client.ts'
import { TextField } from '@/shared/ui/atoms/TextField.tsx'
import { Dialog } from '@/shared/ui/molecules/Dialog.tsx'
import { useToast } from '@/shared/ui/toast/ToastProvider.tsx'
import { failureText } from '@/shared/ui/toast/failure.ts'
import { deleteAmortization, stopAmortization } from '../api/amortization.api.ts'
import {
  dayInputToMs,
  deleteBlockedBody,
  deleteBlockedNote,
  maxReasonLength,
  minReasonLength,
  msToDayInput,
  todayInput,
} from '../model/amortization.form.ts'
import type { Amortization } from '../model/amortization.types.ts'

type StopProps = {
  asset: Amortization
  onClose: () => void
  onStopped: () => void
}

/** Asks for a stop date and a reason, then stops the asset. */
export function StopAssetDialog({ asset, onClose, onStopped }: StopProps) {
  const toast = useToast()
  const [date, setDate] = useState(todayInput())
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const lock = useRef(false)

  const earliest = msToDayInput(asset.acquiredAt)
  const dateProblem =
    dayInputToMs(date) === null ? 'Tanggal berhenti wajib diisi.' : date < earliest ? 'Tanggal berhenti tidak boleh sebelum tanggal perolehan.' : undefined
  const reasonLength = reason.trim().length
  const reasonProblem =
    reasonLength > 0 && reasonLength < minReasonLength ? `Alasan minimal ${minReasonLength} karakter.` : reasonLength > maxReasonLength ? `Alasan maksimal ${maxReasonLength} karakter.` : undefined
  const valid = !dateProblem && reasonLength >= minReasonLength && !reasonProblem

  async function confirm() {
    const stoppedAt = dayInputToMs(date)
    if (!valid || stoppedAt === null || lock.current) return
    lock.current = true
    setSaving(true)
    try {
      await stopAmortization(asset.id, stoppedAt, reason.trim())
      toast.success('Aset dihentikan.', asset.name)
      onStopped()
    } catch (error: unknown) {
      toast.error('Aset gagal dihentikan.', failureText(error, 'Coba lagi.'))
    } finally {
      lock.current = false
      setSaving(false)
    }
  }

  return (
    <Dialog
      title="Hentikan amortisasi?"
      body={asset.name}
      note="Beban amortisasi berhenti pada tanggal ini. Riwayat sebelum tanggal berhenti tetap tersimpan."
      cancelLabel="Batal"
      confirmLabel={saving ? 'Menghentikan...' : 'Hentikan aset'}
      confirmDisabled={!valid || saving}
      onCancel={onClose}
      onConfirm={() => void confirm()}
    >
      <TextField
        label="Tanggal berhenti"
        name="stop-date"
        type="date"
        value={date}
        min={earliest}
        invalid={Boolean(dateProblem)}
        hint={dateProblem}
        onChange={(event) => setDate(event.target.value)}
      />
      <TextField
        label="Alasan"
        name="stop-reason"
        value={reason}
        placeholder="Mis. aset dijual atau rusak berat"
        invalid={Boolean(reasonProblem)}
        hint={reasonProblem}
        onChange={(event) => setReason(event.target.value)}
      />
    </Dialog>
  )
}

type DeleteProps = {
  asset: Amortization
  onClose: () => void
  onDeleted: () => void
}

/** Confirms deletion, and explains why when the server refuses a running asset. */
export function DeleteAssetDialog({ asset, onClose, onDeleted }: DeleteProps) {
  const toast = useToast()
  const [blocked, setBlocked] = useState(false)
  const [saving, setSaving] = useState(false)
  const lock = useRef(false)

  async function confirm() {
    if (lock.current) return
    lock.current = true
    setSaving(true)
    try {
      await deleteAmortization(asset.id)
      toast.success('Aset dihapus.', asset.name)
      onDeleted()
    } catch (error: unknown) {
      if (error instanceof ApiError && (error.status === 409 || error.status === 422)) {
        setBlocked(true)
      } else {
        toast.error('Aset gagal dihapus.', failureText(error, 'Coba lagi.'))
      }
    } finally {
      lock.current = false
      setSaving(false)
    }
  }

  if (blocked) {
    return (
      <Dialog
        title="Aset tidak dapat dihapus"
        body={deleteBlockedBody}
        note={deleteBlockedNote}
        confirmLabel="Mengerti"
        onCancel={onClose}
        onConfirm={onClose}
      />
    )
  }

  return (
    <Dialog
      title="Hapus aset?"
      body={asset.name}
      note="Aset yang belum mulai diamortisasi akan dihapus permanen."
      cancelLabel="Batal"
      confirmLabel={saving ? 'Menghapus...' : 'Hapus aset'}
      confirmDisabled={saving}
      onCancel={onClose}
      onConfirm={() => void confirm()}
    />
  )
}
