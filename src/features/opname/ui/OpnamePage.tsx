import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { getSession } from '@/features/auth/model/session.ts'
import { Button } from '@/shared/ui/atoms/Button.tsx'
import { Checkbox } from '@/shared/ui/atoms/Checkbox.tsx'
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
import { useStaffOptions } from '@/features/auth/model/useStaffOptions.ts'
import { csvFilename, downloadCsv } from '@/shared/lib/csv.ts'
import { useListQuery, useSearchInput } from '@/shared/lib/useListQuery.ts'
import { periodLabel } from '@/shared/api/time-range.ts'
import type { PageMeta } from '@/shared/api/pagination.ts'
import { SelectField } from '@/shared/ui/atoms/SelectField.tsx'
import { exportOpnames, listOpnames } from '../api/opname.api.ts'
import { changeLabel } from '../model/opname.form.ts'
import type { Opname } from '../model/opname.types.ts'

function stamp() {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date())
}

export function OpnamePage() {
  const navigate = useNavigate()
  const toast = useToast()
  const session = getSession()
  const list = useListQuery()
  const { update, page, perPage } = list
  const q = list.get('q')
  const staff = list.get('petugas')
  const staffOptions = useStaffOptions()
  const [search, setSearch] = useSearchInput(q, useCallback((next: string) => update({ q: next }), [update]))
  const [rows, setRows] = useState<Opname[]>([])
  const [meta, setMeta] = useState<PageMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const request = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const keep = needle
      ? (item: Opname) => `${item.code} ${item.name} ${item.sku} ${item.reason}`.toLowerCase().includes(needle)
      : undefined
    return {
      query: {
        processed_by: staff || undefined,
        start_ms: list.periodMs ? String(list.periodMs.start_ms) : undefined,
        end_ms: list.periodMs ? String(list.periodMs.end_ms) : undefined,
      },
      keep,
    }
  }, [q, staff, list.periodMs])

  useEffect(() => {
    let active = true
    listOpnames(request, page, perPage)
      .then((result) => {
        if (!active) return
        setRows(result.data)
        setMeta(result.meta)
        setLoading(false)
      })
      .catch((error: unknown) => {
        if (!active) return
        setLoading(false)
        toast.error('Daftar opname gagal dimuat.', failureText(error, 'Server tidak menjawab.'))
      })
    return () => {
      active = false
    }
  }, [toast, request, page, perPage])

  const staffName = staffOptions.find((item) => item.id === staff)?.name ?? staff
  const chips = [
    q.trim() ? { id: 'q', label: `Cari: ${q.trim()}`, onRemove: () => update({ q: undefined }) } : null,
    staff ? { id: 'petugas', label: `Petugas: ${staffName}`, onRemove: () => update({ petugas: undefined }) } : null,
    list.periodMs ? { id: 'periode', label: `Periode: ${periodLabel(list.range, list.from, list.to)}`, onRemove: () => update({ periode: undefined, from: undefined, to: undefined }) } : null,
  ].filter((chip) => chip !== null)

  async function exportCsv() {
    try {
      const data = await exportOpnames(request)
      downloadCsv(
        csvFilename('opname'),
        ['Kode', 'Produk', 'SKU', 'Sebelum', 'Sesudah', 'Perubahan', 'Alasan', 'Tanggal'],
        data.map((item) => [item.code, item.name, item.sku, item.before, item.after, item.change, item.reason, item.at]),
      )
    } catch (error: unknown) {
      toast.error('Ekspor CSV gagal.', failureText(error, 'Data tidak bisa diekspor.'))
    }
  }

  const selected = rows.find((item) => item.id === selectedId) ?? null

  return (
    <section className="dash-page">
      <PageHeader section="Opname" detail={`${stamp()} · ${session?.name ?? ''}`} />
      <Card title="Daftar koreksi opname">
        <ListToolbar
          search={
            <TextField
              hideLabel
              label="Cari"
              name="opname-search"
              value={search}
              placeholder="Cari kode / nama / SKU"
              onChange={(event) => setSearch(event.target.value)}
            />
          }
          filter={
            <FilterPopover
              values={{ petugas: staff, periode: list.periodMs ? list.range : '', from: list.from, to: list.to }}
              count={[staff, list.periodMs ? list.range : ''].filter(Boolean).length}
              isValid={periodIsValid}
              onApply={(next) => update({ ...next, from: next.periode === 'custom' ? next.from : '', to: next.periode === 'custom' ? next.to : '' })}
            >
              {(draft, set) => (
                <>
                  {staffOptions.length > 0 ? (
                    <SelectField label="Petugas" name="list-staff" value={draft.petugas} onChange={(event) => set({ petugas: event.target.value })}>
                      <option value="">Semua petugas</option>
                      {staffOptions.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </SelectField>
                  ) : null}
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
          primary={<Button onClick={() => navigate('/opname/baru')}>Koreksi baru</Button>}
        />
        <ActiveFilters filters={chips} onReset={list.reset} />
        {loading ? (
          <Text className="product-block">Memuat opname…</Text>
        ) : meta && rows.length === 0 ? (
  <EmptyState title="Data tidak ditemukan." body="Ubah atau reset filter untuk melihat data lain." />
        ) : (
          <Table caption="Daftar koreksi opname">
            <TableHeader>
              <TableHeaderCell className="product-check" />
              <TableHeaderCell>Kode</TableHeaderCell>
              <TableHeaderCell>Produk</TableHeaderCell>
              <TableHeaderCell>Perubahan</TableHeaderCell>
              <TableHeaderCell>Alasan</TableHeaderCell>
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
                  <TableCell>{changeLabel(item.change, item.unit)}</TableCell>
                  <TableCell>{item.reason}</TableCell>
                  <TableCell>{item.at}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter
              colSpan={6}
              start={`Menampilkan ${rows.length} dari ${meta?.total ?? 0} koreksi`}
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
          <Button variant="secondary" onClick={() => selected && navigate(`/opname/${selected.id}`)}>
            Lihat detail
          </Button>
          </div>
        ) : null}
      </Card>
    </section>
  )
}
