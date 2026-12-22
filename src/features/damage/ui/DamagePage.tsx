import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { getSession } from '@/features/auth/model/session.ts'
import { Button } from '@/shared/ui/atoms/Button.tsx'
import { Checkbox } from '@/shared/ui/atoms/Checkbox.tsx'
import { SelectField } from '@/shared/ui/atoms/SelectField.tsx'
import { TextField } from '@/shared/ui/atoms/TextField.tsx'
import { Text } from '@/shared/ui/atoms/Text.tsx'
import { Card } from '@/shared/ui/molecules/Card.tsx'
import { PageHeader } from '@/shared/ui/molecules/PageHeader.tsx'
import { Table, TableBody, TableCell, TableFooter, TableHeader, TableHeaderCell, TableRow } from '@/shared/ui/molecules/Table.tsx'
import { useToast } from '@/shared/ui/toast/ToastProvider.tsx'
import { failureText } from '@/shared/ui/toast/failure.ts'
import { FilterPopover } from '@/shared/ui/molecules/FilterPopover.tsx'
import { ListToolbar } from '@/shared/ui/molecules/ListToolbar.tsx'
import { ActiveFilters } from '@/shared/ui/molecules/ActiveFilters.tsx'
import { EmptyState } from '@/shared/ui/molecules/EmptyState.tsx'
import { Pagination } from '@/shared/ui/molecules/Pagination.tsx'
import { PeriodFilter } from '@/shared/ui/molecules/PeriodFilter.tsx'
import { periodIsValid } from '@/shared/lib/periodDraft.ts'
import { csvFilename, downloadCsv } from '@/shared/lib/csv.ts'
import { useListQuery, useSearchInput } from '@/shared/lib/useListQuery.ts'
import { periodLabel } from '@/shared/api/time-range.ts'
import type { PageMeta } from '@/shared/api/pagination.ts'
import { dispositionToApi } from '@/shared/api/mappers.ts'
import { exportDamages, listDamages } from '../api/damage.api.ts'
import { dispositions } from '../model/damage.form.ts'
import type { Damage } from '../model/damage.types.ts'

function stamp() {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date())
}

export function DamagePage() {
  const navigate = useNavigate()
  const toast = useToast()
  const session = getSession()
  const list = useListQuery()
  const { update, page, perPage } = list
  const q = list.get('q')
  const disposition = list.get('disposisi')
  const [search, setSearch] = useSearchInput(q, useCallback((next: string) => update({ q: next }), [update]))
  const [rows, setRows] = useState<Damage[]>([])
  const [meta, setMeta] = useState<PageMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const request = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const keep = needle ? (item: Damage) => `${item.code} ${item.name} ${item.sku}`.toLowerCase().includes(needle) : undefined
    return {
      query: {
        disposition: disposition ? dispositionToApi(disposition) : undefined,
        start_ms: list.periodMs ? String(list.periodMs.start_ms) : undefined,
        end_ms: list.periodMs ? String(list.periodMs.end_ms) : undefined,
      },
      keep,
    }
  }, [q, disposition, list.periodMs])

  useEffect(() => {
    let active = true
    listDamages(request, page, perPage)
      .then((result) => {
        if (!active) return
        setRows(result.data)
        setMeta(result.meta)
        setLoading(false)
      })
      .catch((error: unknown) => {
        if (!active) return
        setLoading(false)
        toast.error('Daftar barang rusak gagal dimuat.', failureText(error, 'Server tidak menjawab.'))
      })
    return () => {
      active = false
    }
  }, [toast, request, page, perPage])

  const chips = [
    q.trim() ? { id: 'q', label: `Cari: ${q.trim()}`, onRemove: () => update({ q: undefined }) } : null,
    disposition ? { id: 'disposisi', label: `Disposisi: ${disposition}`, onRemove: () => update({ disposisi: undefined }) } : null,
    list.periodMs ? { id: 'periode', label: `Periode: ${periodLabel(list.range, list.from, list.to)}`, onRemove: () => update({ periode: undefined, from: undefined, to: undefined }) } : null,
  ].filter((chip) => chip !== null)

  async function exportCsv() {
    try {
      const data = await exportDamages(request)
      downloadCsv(
        csvFilename('barang-rusak'),
        ['Kode', 'Produk', 'SKU', 'Jumlah', 'Disposisi', 'Catatan', 'Tanggal'],
        data.map((item) => [item.code, item.name, item.sku, item.quantity, item.dispositionLabel, item.note, item.at]),
      )
    } catch (error: unknown) {
      toast.error('Ekspor CSV gagal.', failureText(error, 'Data tidak bisa diekspor.'))
    }
  }

  const selected = rows.find((item) => item.id === selectedId) ?? null

  return (
    <section className="dash-page">
      <PageHeader section="Barang Rusak" detail={`${stamp()} · ${session?.name ?? ''}`} />
      <Card title="Daftar barang rusak">
        <ListToolbar
          search={
            <TextField hideLabel label="Cari" name="damage-search" value={search} placeholder="Cari kode / nama / SKU" onChange={(event) => setSearch(event.target.value)} />
          }
          filter={
            <FilterPopover
              values={{ disposisi: disposition, periode: list.periodMs ? list.range : '', from: list.from, to: list.to }}
              count={[disposition, list.periodMs ? list.range : ''].filter(Boolean).length}
              isValid={periodIsValid}
              onApply={(next) => update({ ...next, from: next.periode === 'custom' ? next.from : '', to: next.periode === 'custom' ? next.to : '' })}
            >
              {(draft, set) => (
                <>
                  <SelectField label="Disposisi" name="damage-filter" value={draft.disposisi} onChange={(event) => set({ disposisi: event.target.value })}>
                    <option value="">Semua disposisi</option>
                    {dispositions.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </SelectField>
                  <PeriodFilter periode={draft.periode} from={draft.from} to={draft.to} onChange={(next) => set(next)} />
                </>
              )}
            </FilterPopover>
          }
          secondary={
            <Button variant="secondary" onClick={() => void exportCsv()}>
              Ekspor CSV
            </Button>
          }
          primary={session?.role === 'petugas' ? <Button onClick={() => navigate('/barang-rusak/baru')}>Catatan baru</Button> : undefined}
        />
        <ActiveFilters filters={chips} onReset={list.reset} />
        {loading ? (
          <Text className="product-block">Memuat barang rusak…</Text>
        ) : meta && rows.length === 0 ? (
  <EmptyState title="Data tidak ditemukan." body="Ubah atau reset filter untuk melihat data lain." />
        ) : (
          <Table caption="Daftar barang rusak">
            <TableHeader>
              <TableHeaderCell className="product-check" />
              <TableHeaderCell>Kode</TableHeaderCell>
              <TableHeaderCell>Produk</TableHeaderCell>
              <TableHeaderCell>Jumlah</TableHeaderCell>
              <TableHeaderCell>Disposisi</TableHeaderCell>
              <TableHeaderCell>Tanggal</TableHeaderCell>
            </TableHeader>
            <TableBody>
              {rows.map((item) => (
                <TableRow key={item.id} selected={item.id === selectedId}>
                  <TableCell className="product-check">
                    <Checkbox
                      hideLabel
                      label={`Pilih ${item.code}`}
                      name={`pick-${item.id}`}
                      checked={selectedId === item.id}
                      onChange={(event) => setSelectedId(event.target.checked ? item.id : null)}
                    />
                  </TableCell>
                  <TableCell>{item.code}</TableCell>
                  <TableCell>{item.name}</TableCell>
                  <TableCell>
                    {item.quantity} {item.unit.toUpperCase()}
                  </TableCell>
                  <TableCell>{item.dispositionLabel}</TableCell>
                  <TableCell>{item.at}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter
              colSpan={6}
              start={`Menampilkan ${rows.length} dari ${meta?.total ?? 0} catatan`}
              end={
                <Pagination
                  page={meta?.page ?? page}
                  lastPage={meta?.last_page ?? 1}
                  onPage={(next) => update({ page: next > 1 ? String(next) : undefined })}
                />
              }
            />
          </Table>
        )}
        {selected ? (
          <div className="product-form-actions product-form-actions-start">
          <Button variant="secondary" onClick={() => selected && navigate(`/barang-rusak/${selected.id}`)}>
            Lihat detail
          </Button>
          </div>
        ) : null}
      </Card>
    </section>
  )
}
