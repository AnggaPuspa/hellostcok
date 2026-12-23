import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { getSession } from '@/features/auth/model/session.ts'
import { formatRupiah } from '@/shared/lib/format.ts'
import { csvFilename, downloadBlob } from '@/shared/lib/csv.ts'
import { useListQuery, useSearchInput } from '@/shared/lib/useListQuery.ts'
import type { PageMeta } from '@/shared/api/pagination.ts'
import { Button } from '@/shared/ui/atoms/Button.tsx'
import { Pill } from '@/shared/ui/atoms/Pill.tsx'
import { SelectField } from '@/shared/ui/atoms/SelectField.tsx'
import { TextField } from '@/shared/ui/atoms/TextField.tsx'
import { ActiveFilters } from '@/shared/ui/molecules/ActiveFilters.tsx'
import { Card } from '@/shared/ui/molecules/Card.tsx'
import { EmptyState } from '@/shared/ui/molecules/EmptyState.tsx'
import { FilterPopover } from '@/shared/ui/molecules/FilterPopover.tsx'
import { ListToolbar } from '@/shared/ui/molecules/ListToolbar.tsx'
import { Metric } from '@/shared/ui/molecules/Metric.tsx'
import { PageHeader } from '@/shared/ui/molecules/PageHeader.tsx'
import { Pagination } from '@/shared/ui/molecules/Pagination.tsx'
import { Panel } from '@/shared/ui/molecules/Panel.tsx'
import { Table, TableBody, TableCell, TableFooter, TableHeader, TableHeaderCell, TableRow } from '@/shared/ui/molecules/Table.tsx'
import { useToast } from '@/shared/ui/toast/ToastProvider.tsx'
import { failureText } from '@/shared/ui/toast/failure.ts'
import { exportAmortizations, getAmortizationSummary, listAmortizations } from '../api/amortization.api.ts'
import { categoryLabel, formatDay, hasStarted, statusFilters, statusLabel, statusTone } from '../model/amortization.form.ts'
import { amortizationCategories, type Amortization, type AmortizationSummary } from '../model/amortization.types.ts'
import { DeleteAssetDialog, StopAssetDialog } from './AssetDialogs.tsx'

type RowDialog = { kind: 'stop'; asset: Amortization } | { kind: 'delete'; asset: Amortization }

function stamp() {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date())
}

function money(value: number | undefined) {
  return value === undefined ? '-' : formatRupiah(value)
}

export function AmortizationPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const session = getSession()
  const isAdmin = session?.role === 'admin'
  const list = useListQuery()
  const { update, page, perPage } = list
  const q = list.get('q')
  const status = list.get('status')
  const category = list.get('kategori')
  const [search, setSearch] = useSearchInput(q, useCallback((next: string) => update({ q: next }), [update]))
  const [rows, setRows] = useState<Amortization[]>([])
  const [meta, setMeta] = useState<PageMeta | null>(null)
  const [summary, setSummary] = useState<AmortizationSummary | null>(null)
  const [failed, setFailed] = useState(false)
  const [reload, setReload] = useState(0)
  const [dialog, setDialog] = useState<RowDialog | null>(null)

  const query = useMemo(() => ({ status, category, q }), [status, category, q])

  useEffect(() => {
    let active = true
    listAmortizations(query, page, perPage)
      .then((result) => {
        if (!active) return
        setRows(result.data)
        setMeta(result.meta)
        setFailed(false)
      })
      .catch((error: unknown) => {
        if (!active) return
        setFailed(true)
        toast.error('Daftar aset gagal dimuat.', failureText(error, 'Server tidak menjawab.'))
      })
    return () => {
      active = false
    }
  }, [toast, query, page, perPage, reload])

  useEffect(() => {
    let active = true
    getAmortizationSummary()
      .then((result) => {
        if (active) setSummary(result)
      })
      .catch(() => {
        if (active) setSummary(null)
      })
    return () => {
      active = false
    }
  }, [reload])

  const chips = [
    q.trim() ? { id: 'q', label: `Cari: ${q.trim()}`, onRemove: () => update({ q: undefined }) } : null,
    status ? { id: 'status', label: `Status: ${statusLabel[status as keyof typeof statusLabel] ?? status}`, onRemove: () => update({ status: undefined }) } : null,
    category ? { id: 'kategori', label: `Kategori: ${categoryLabel(category)}`, onRemove: () => update({ kategori: undefined }) } : null,
  ].filter((chip) => chip !== null)

  async function exportCsv() {
    try {
      downloadBlob(csvFilename('amortisasi'), await exportAmortizations(query))
    } catch (error: unknown) {
      toast.error('Ekspor CSV gagal.', failureText(error, 'Data tidak bisa diekspor.'))
    }
  }

  function done() {
    setDialog(null)
    setReload((count) => count + 1)
  }

  const filtered = Boolean(q.trim() || status || category)

  return (
    <section className="dash-page">
      <PageHeader section="Amortisasi" detail={`${stamp()} · ${session?.name ?? ''}`} />

      <Panel title="Ringkasan amortisasi" meta="Dihitung server dari semua aset tercatat">
        <div className="dash-metrics">
          <Metric label="Total perolehan" value={money(summary?.totalCost)} tone="neutral" note="Biaya perolehan" detail={summary ? `${summary.activeCount} aset aktif` : 'Semua aset tercatat'} />
          <Metric label="Beban bulan ini" value={money(summary?.monthExpense)} tone="neutral" note="Bulan berjalan" detail="Amortisasi dibebankan" />
          <Metric label="Akumulasi amortisasi" value={money(summary?.accumulated)} tone="neutral" note="Sampai hari ini" detail="Total yang sudah dibebankan" />
          <Metric label="Nilai buku" value={money(summary?.bookValue)} tone="neutral" note="Perolehan dikurangi akumulasi" detail="Nilai tercatat saat ini" />
        </div>
      </Panel>

      <Card
        title="Daftar aset"
        actions={
          <>
            <FilterPopover
              values={{ status, kategori: category }}
              count={[status, category].filter(Boolean).length}
              onApply={(next) => update(next)}
            >
              {(draft, set) => (
                <>
                  <SelectField label="Status" name="amort-status" value={draft.status} onChange={(event) => set({ status: event.target.value })}>
                    {statusFilters.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </SelectField>
                  <SelectField label="Kategori" name="amort-category" value={draft.kategori} onChange={(event) => set({ kategori: event.target.value })}>
                    <option value="">Semua kategori</option>
                    {amortizationCategories.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </SelectField>
                </>
              )}
            </FilterPopover>
            <Button variant="secondary" onClick={() => void exportCsv()}>
              Ekspor CSV
            </Button>
            {isAdmin ? <Button onClick={() => navigate('/amortisasi/tambah')}>Tambah aset</Button> : null}
          </>
        }
      >
        <ListToolbar
          search={
            <TextField
              hideLabel
              label="Cari"
              name="amort-search"
              value={search}
              placeholder="Cari nama aset"
              onChange={(event) => setSearch(event.target.value)}
            />
          }
        />
        <ActiveFilters filters={chips} onReset={list.reset} />

        {failed ? (
          <EmptyState
            title="Aset gagal dimuat."
            body="Periksa koneksi, lalu coba lagi."
            action={
              <Button variant="secondary" onClick={() => { setFailed(false); setReload((count) => count + 1) }}>
                Coba lagi
              </Button>
            }
          />
        ) : !meta ? (
          <EmptyState title="Memuat aset..." />
        ) : rows.length === 0 ? (
          filtered ? (
            <EmptyState title="Aset tidak ditemukan." body="Ubah atau reset filter untuk melihat aset lain." />
          ) : (
            <EmptyState
              title="Belum ada aset."
              body={isAdmin ? 'Catat aset tetap pertama untuk mulai menghitung amortisasi.' : 'Admin belum mencatat aset tetap.'}
              action={isAdmin ? <Button onClick={() => navigate('/amortisasi/tambah')}>Tambah aset</Button> : undefined}
            />
          )
        ) : (
          <Table caption="Daftar aset amortisasi" className="amort-table">
            <TableHeader>
              <TableHeaderCell>Nama</TableHeaderCell>
              <TableHeaderCell>Kategori</TableHeaderCell>
              <TableHeaderCell>Tanggal perolehan</TableHeaderCell>
              <TableHeaderCell className="hs-num">Biaya perolehan</TableHeaderCell>
              <TableHeaderCell className="hs-num">Umur (bln)</TableHeaderCell>
              <TableHeaderCell className="hs-num">Amortisasi/bulan</TableHeaderCell>
              <TableHeaderCell className="hs-num">Akumulasi</TableHeaderCell>
              <TableHeaderCell className="hs-num">Nilai buku</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
              <TableHeaderCell>Aksi</TableHeaderCell>
            </TableHeader>
            <TableBody>
              {rows.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>{item.name}</TableCell>
                  <TableCell>{categoryLabel(item.category)}</TableCell>
                  <TableCell>{formatDay(item.acquiredAt)}</TableCell>
                  <TableCell className="hs-num">{formatRupiah(item.cost)}</TableCell>
                  <TableCell className="hs-num">{item.lifeMonths}</TableCell>
                  <TableCell className="hs-num">{formatRupiah(item.monthly)}</TableCell>
                  <TableCell className="hs-num">{formatRupiah(item.accumulated)}</TableCell>
                  <TableCell className="hs-num">{formatRupiah(item.bookValue)}</TableCell>
                  <TableCell>
                    <Pill tone={statusTone[item.status]}>{statusLabel[item.status]}</Pill>
                  </TableCell>
                  <TableCell>
                    <div className="amort-actions">
                      <Button variant="secondary" onClick={() => navigate(`/amortisasi/${item.id}`)}>
                        Detail
                      </Button>
                      {isAdmin ? (
                        <Button variant="secondary" onClick={() => navigate(`/amortisasi/${item.id}/ubah`)}>
                          Ubah
                        </Button>
                      ) : null}
                      {isAdmin && item.status === 'aktif' && hasStarted(item) ? (
                        <Button variant="secondary" className="is-quiet" onClick={() => setDialog({ kind: 'stop', asset: item })}>
                          Hentikan
                        </Button>
                      ) : null}
                      {isAdmin && !hasStarted(item) ? (
                        <Button variant="secondary" className="is-quiet" onClick={() => setDialog({ kind: 'delete', asset: item })}>
                          Hapus
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter
              colSpan={10}
              start={`Menampilkan ${rows.length} dari ${meta.total} aset`}
              end={<Pagination page={meta.page} lastPage={meta.last_page} onPage={(next) => update({ page: next > 1 ? String(next) : undefined })} />}
            />
          </Table>
        )}
      </Card>

      {dialog?.kind === 'stop' ? <StopAssetDialog asset={dialog.asset} onClose={() => setDialog(null)} onStopped={done} /> : null}
      {dialog?.kind === 'delete' ? <DeleteAssetDialog asset={dialog.asset} onClose={() => setDialog(null)} onDeleted={done} /> : null}
    </section>
  )
}
