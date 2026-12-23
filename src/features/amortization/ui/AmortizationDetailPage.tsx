import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { getSession } from '@/features/auth/model/session.ts'
import { formatRupiah } from '@/shared/lib/format.ts'
import { csvFilename, downloadCsv } from '@/shared/lib/csv.ts'
import { Button } from '@/shared/ui/atoms/Button.tsx'
import { Pill } from '@/shared/ui/atoms/Pill.tsx'
import { Text } from '@/shared/ui/atoms/Text.tsx'
import { Card } from '@/shared/ui/molecules/Card.tsx'
import { EmptyState } from '@/shared/ui/molecules/EmptyState.tsx'
import { PageHeader } from '@/shared/ui/molecules/PageHeader.tsx'
import { Table, TableBody, TableCell, TableFooter, TableHeader, TableHeaderCell, TableRow } from '@/shared/ui/molecules/Table.tsx'
import { useToast } from '@/shared/ui/toast/ToastProvider.tsx'
import { failureText } from '@/shared/ui/toast/failure.ts'
import { getAmortization } from '../api/amortization.api.ts'
import {
  categoryLabel,
  formatDay,
  formatPeriod,
  hasStarted,
  methodLabel,
  scheduleStatusLabel,
  statusLabel,
  statusTone,
} from '../model/amortization.form.ts'
import type { AmortizationDetail } from '../model/amortization.types.ts'
import { DeleteAssetDialog, StopAssetDialog } from './AssetDialogs.tsx'

function stamp() {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date())
}

export function AmortizationDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const session = getSession()
  const isAdmin = session?.role === 'admin'
  const [asset, setAsset] = useState<AmortizationDetail | null>(null)
  const [failed, setFailed] = useState(false)
  const [reload, setReload] = useState(0)
  const [dialog, setDialog] = useState<'stop' | 'delete' | null>(null)

  useEffect(() => {
    let active = true
    getAmortization(id)
      .then((result) => {
        if (!active) return
        setAsset(result)
        setFailed(false)
      })
      .catch((error: unknown) => {
        if (!active) return
        setFailed(true)
        toast.error('Aset gagal dimuat.', failureText(error, 'Data tidak ditemukan.'))
      })
    return () => {
      active = false
    }
  }, [id, toast, reload])

  function exportSchedule() {
    if (!asset) return
    downloadCsv(
      csvFilename(`amortisasi-${asset.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'aset'}`),
      ['Periode', 'Beban amortisasi', 'Akumulasi', 'Nilai buku', 'Status'],
      asset.schedule.map((row) => [row.period, row.expense, row.accumulated, row.bookValue, scheduleStatusLabel(row.status)]),
    )
  }

  const header = <PageHeader section="Amortisasi" detail={`${stamp()} · ${session?.name ?? ''}`} />

  if (failed) {
    return (
      <section className="dash-page">
        {header}
        <Card title="Detail aset" className="product-card">
          <EmptyState
            title="Aset gagal dimuat."
            body="Aset tidak ditemukan atau server tidak menjawab."
            action={
              <>
                <Button variant="secondary" onClick={() => { setFailed(false); setReload((count) => count + 1) }}>
                  Coba lagi
                </Button>
                <Button variant="secondary" onClick={() => navigate('/amortisasi')}>
                  Kembali ke daftar
                </Button>
              </>
            }
          />
        </Card>
      </section>
    )
  }

  if (!asset) {
    return (
      <section className="dash-page">
        {header}
        <Card title="Detail aset" className="product-card">
          <EmptyState title="Memuat aset..." />
        </Card>
      </section>
    )
  }

  const started = hasStarted(asset)
  const facts: [string, string][] = [
    ['Kategori', categoryLabel(asset.category)],
    ['Tanggal perolehan', formatDay(asset.acquiredAt)],
    ['Biaya perolehan', formatRupiah(asset.cost)],
    ['Nilai residu', formatRupiah(asset.residual)],
    ['Umur ekonomis', `${asset.lifeMonths} bulan`],
    ['Metode', methodLabel],
    ['Amortisasi per bulan', formatRupiah(asset.monthly)],
    ['Akumulasi s.d. hari ini', formatRupiah(asset.accumulated)],
    ['Nilai buku', formatRupiah(asset.bookValue)],
  ]

  return (
    <section className="dash-page">
      {header}
      <Card
        title={asset.name}
        className="product-card"
        actions={
          <>
            <Button variant="secondary" onClick={exportSchedule}>
              Ekspor CSV
            </Button>
            {isAdmin ? (
              <Button variant="secondary" onClick={() => navigate(`/amortisasi/${asset.id}/ubah`)}>
                Ubah
              </Button>
            ) : null}
            {isAdmin && asset.status === 'aktif' && started ? (
              <Button variant="secondary" onClick={() => setDialog('stop')}>
                Hentikan
              </Button>
            ) : null}
            {isAdmin && !started ? (
              <Button variant="secondary" onClick={() => setDialog('delete')}>
                Hapus
              </Button>
            ) : null}
          </>
        }
      >
        <div>
          <Pill tone={statusTone[asset.status]}>{statusLabel[asset.status]}</Pill>
        </div>
        <div className="amort-facts">
          {facts.map(([label, value]) => (
            <div key={label}>
              <Text>{label}</Text>
              <Text>{value}</Text>
            </div>
          ))}
        </div>
        {asset.note ? <Text className="product-block">Catatan: {asset.note}</Text> : null}
        {asset.status === 'dihentikan' && asset.stoppedAt ? (
          <Text className="product-block">
            Dihentikan pada {formatDay(asset.stoppedAt)}
            {asset.stopReason ? ` · Alasan: ${asset.stopReason}` : ''}
          </Text>
        ) : null}

        {asset.schedule.length === 0 ? (
          <EmptyState title="Belum ada jadwal." body="Jadwal bulanan muncul setelah server menghitung amortisasi aset ini." />
        ) : (
          <Table caption="Jadwal amortisasi bulanan">
            <TableHeader>
              <TableHeaderCell>Periode</TableHeaderCell>
              <TableHeaderCell className="hs-num">Beban amortisasi</TableHeaderCell>
              <TableHeaderCell className="hs-num">Akumulasi</TableHeaderCell>
              <TableHeaderCell className="hs-num">Nilai buku</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
            </TableHeader>
            <TableBody>
              {asset.schedule.map((row) => (
                <TableRow key={row.period}>
                  <TableCell>{formatPeriod(row.period)}</TableCell>
                  <TableCell className="hs-num">{formatRupiah(row.expense)}</TableCell>
                  <TableCell className="hs-num">{formatRupiah(row.accumulated)}</TableCell>
                  <TableCell className="hs-num">{formatRupiah(row.bookValue)}</TableCell>
                  <TableCell>{scheduleStatusLabel(row.status)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter colSpan={5} start={`Menampilkan ${asset.schedule.length} bulan`} />
          </Table>
        )}
        <div className="product-form-actions product-form-actions-start">
          <Button variant="secondary" onClick={() => navigate('/amortisasi')}>
            Kembali ke daftar
          </Button>
        </div>
      </Card>

      {dialog === 'stop' ? <StopAssetDialog asset={asset} onClose={() => setDialog(null)} onStopped={() => { setDialog(null); setReload((count) => count + 1) }} /> : null}
      {dialog === 'delete' ? <DeleteAssetDialog asset={asset} onClose={() => setDialog(null)} onDeleted={() => navigate('/amortisasi')} /> : null}
    </section>
  )
}
