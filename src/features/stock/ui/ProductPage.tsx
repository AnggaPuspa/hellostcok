import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { getSession } from '@/features/auth/model/session.ts'
import { PageHeader } from '@/shared/ui/molecules/PageHeader.tsx'
import { Button } from '@/shared/ui/atoms/Button.tsx'
import { Text } from '@/shared/ui/atoms/Text.tsx'
import { Checkbox } from '@/shared/ui/atoms/Checkbox.tsx'
import { SelectField } from '@/shared/ui/atoms/SelectField.tsx'
import { TextField } from '@/shared/ui/atoms/TextField.tsx'
import { Card } from '@/shared/ui/molecules/Card.tsx'
import { Dialog } from '@/shared/ui/molecules/Dialog.tsx'
import { Table, TableBody, TableCell, TableFooter, TableHeader, TableHeaderCell, TableRow } from '@/shared/ui/molecules/Table.tsx'
import { useToast } from '@/shared/ui/toast/ToastProvider.tsx'
import { failureText } from '@/shared/ui/toast/failure.ts'
import { FilterPopover } from '@/shared/ui/molecules/FilterPopover.tsx'
import { ListToolbar } from '@/shared/ui/molecules/ListToolbar.tsx'
import { ActiveFilters } from '@/shared/ui/molecules/ActiveFilters.tsx'
import { EmptyState } from '@/shared/ui/molecules/EmptyState.tsx'
import { Pagination } from '@/shared/ui/molecules/Pagination.tsx'
import { csvFilename, downloadCsv } from '@/shared/lib/csv.ts'
import { useListQuery, useSearchInput } from '@/shared/lib/useListQuery.ts'
import type { PageMeta } from '@/shared/api/pagination.ts'
import { deleteStock, exportStocks, getStocks, listStocks } from '../api/stock.api.ts'
import type { StockItem } from '../model/stock.types.ts'

type ProductDialog =
  | { kind: 'blocked'; item: StockItem }
  | { kind: 'confirm'; item: StockItem }
  | { kind: 'deleted'; name: string }

function stockLabel(item: StockItem) {
  return `${item.quantity} ${item.unit.toUpperCase()}`
}

export function ProductPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const session = getSession()
  const list = useListQuery()
  const { update, page, perPage } = list
  const q = list.get('q')
  const category = list.get('kategori')
  const location = list.get('lokasi')
  const sort = list.get('urut')
  const [search, setSearch] = useSearchInput(q, useCallback((next: string) => update({ q: next }), [update]))
  const [stocks, setStocks] = useState<StockItem[]>([])
  const [meta, setMeta] = useState<PageMeta | null>(null)
  const [catalog, setCatalog] = useState<StockItem[]>([])
  const [reload, setReload] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [dialog, setDialog] = useState<ProductDialog | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const request = useMemo(
    () => ({ query: { q: q.trim() || undefined, category: category || undefined, location: location || undefined, sort: sort || undefined } }),
    [q, category, location, sort],
  )

  useEffect(() => {
    let active = true
    listStocks(request, page, perPage)
      .then((result) => {
        if (!active) return
        setStocks(result.data)
        setMeta(result.meta)
        setError(null)
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (!active) return
        const message = failureText(err, 'Stok tidak bisa dimuat.')
        setError(message)
        setLoading(false)
        toast.error('Daftar produk gagal dimuat.', message)
      })
    return () => {
      active = false
    }
  }, [request, page, perPage, reload, toast])

  useEffect(() => {
    let active = true
    getStocks()
      .then((result) => {
        if (active) setCatalog(result.data)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [reload])

  const categories = useMemo(
    () => [...new Set(catalog.map((item) => item.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id')),
    [catalog],
  )
  const locations = useMemo(
    () => [...new Set(catalog.map((item) => item.location).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id')),
    [catalog],
  )

  const sortLabels: Record<string, string> = {
    name: 'Nama A-Z',
    '-name': 'Nama Z-A',
    '-stock_qty': 'Stok terbanyak',
    stock_qty: 'Stok tersedikit',
    '-updated_at': 'Terbaru diubah',
  }
  const chips = [
    q.trim() ? { id: 'q', label: `Cari: ${q.trim()}`, onRemove: () => update({ q: undefined }) } : null,
    category ? { id: 'kategori', label: `Kategori: ${category}`, onRemove: () => update({ kategori: undefined }) } : null,
    location ? { id: 'lokasi', label: `Lokasi: ${location}`, onRemove: () => update({ lokasi: undefined }) } : null,
    sort ? { id: 'urut', label: `Urut: ${sortLabels[sort] ?? sort}`, onRemove: () => update({ urut: undefined }) } : null,
  ].filter((chip) => chip !== null)

  async function exportCsv() {
    try {
      const rows = await exportStocks(request)
      downloadCsv(
        csvFilename('produk'),
        ['Nama', 'SKU', 'Kategori', 'Lokasi', 'Stok'],
        rows.map((item) => [item.name, item.sku, item.category, item.location, item.quantity]),
      )
    } catch (err: unknown) {
      toast.error('Ekspor CSV gagal.', failureText(err, 'Produk tidak bisa diekspor.'))
    }
  }

  const selected = stocks.find((item) => item.id === selectedId) ?? null
  const total = catalog.reduce((sum, item) => sum + item.quantity, 0)
  const unit = catalog[0]?.unit.toUpperCase() ?? 'UNIT'
  const when = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date())

  function askDelete() {
    if (!selected) return
    setDialog(selected.quantity > 0 ? { kind: 'blocked', item: selected } : { kind: 'confirm', item: selected })
  }

  async function confirmDelete(item: StockItem) {
    try {
      await deleteStock(item.id)
      setReload((current) => current + 1)
      setSelectedId(null)
      setDialog({ kind: 'deleted', name: item.name })
      toast.success('Produk terhapus.', item.name)
    } catch (err: unknown) {
      setDialog(null)
      const message = failureText(err, 'Produk tidak terhapus.')
      setError(message)
      toast.error('Produk gagal dihapus.', message)
    }
  }

  return (
    <section className="dash-page">
      <PageHeader section="Produk" detail={`${when} · ${session?.name ?? ''}`} />

      <Card title="Daftar produk">
        <ListToolbar
          search={
            <TextField
              hideLabel
              label="Cari"
              name="product-search"
              value={search}
              placeholder="Cari nama / SKU / barcode"
              onChange={(event) => setSearch(event.target.value)}
            />
          }
          filter={
            <FilterPopover
              values={{ kategori: category, lokasi: location, urut: sort }}
              count={[category, location, sort].filter(Boolean).length}
              onApply={(next) => update(next)}
            >
              {(draft, set) => (
                <>
                  <SelectField label="Kategori" name="product-category" value={draft.kategori} onChange={(event) => set({ kategori: event.target.value })}>
                    <option value="">Semua kategori</option>
                    {categories.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </SelectField>
                  <SelectField label="Lokasi" name="product-location" value={draft.lokasi} onChange={(event) => set({ lokasi: event.target.value })}>
                    <option value="">Semua lokasi</option>
                    {locations.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </SelectField>
                  <SelectField label="Urutkan" name="product-sort" value={draft.urut} onChange={(event) => set({ urut: event.target.value })}>
                    <option value="">Nama A-Z</option>
                    {Object.entries(sortLabels)
                      .filter(([id]) => id !== 'name')
                      .map(([id, label]) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                  </SelectField>
                </>
              )}
            </FilterPopover>
          }
          secondary={
            <Button variant="secondary" onClick={() => void exportCsv()}>
              Ekspor CSV
            </Button>
          }
          primary={<Button onClick={() => navigate('/produk/tambah')}>Tambah produk</Button>}
        />
        <ActiveFilters filters={chips} onReset={list.reset} />

        {error ? <Text className="banner">{error}</Text> : null}

        {loading ? (
          <Text className="product-block">Memuat produk…</Text>
        ) : meta && stocks.length === 0 ? (
  <EmptyState title="Produk tidak ditemukan." body="Ubah atau reset filter untuk melihat produk lain." />
        ) : (
          <Table caption="Daftar produk">
            <TableHeader>
              <TableHeaderCell className="product-check" />
              <TableHeaderCell>Nama</TableHeaderCell>
              <TableHeaderCell>Foto</TableHeaderCell>
              <TableHeaderCell>SKU/barcode</TableHeaderCell>
              <TableHeaderCell>Kategori</TableHeaderCell>
              <TableHeaderCell>Lokasi</TableHeaderCell>
              <TableHeaderCell>Stok</TableHeaderCell>
            </TableHeader>
            <TableBody>
              {stocks.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="product-check">
                    <Checkbox
                      hideLabel
                      label={`Pilih ${item.name}`}
                      name={`pick-${item.id}`}
                      checked={selectedId === item.id}
                      onChange={(event) => setSelectedId(event.target.checked ? item.id : null)}
                    />
                  </TableCell>
                  <TableCell>{item.name}</TableCell>
                  <TableCell>
                    {item.photoData ? <img className="product-photo" src={item.photoData} alt="" width={48} height={48} /> : null}
                  </TableCell>
                  <TableCell>{item.sku}</TableCell>
                  <TableCell>{item.category}</TableCell>
                  <TableCell>{item.location}</TableCell>
                  <TableCell>{stockLabel(item)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter
              colSpan={7}
              start={`Menampilkan ${stocks.length} dari ${meta?.total ?? 0} produk`}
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

        {loading ? null : (
        <div className="product-actions">
          <Text>
            Total stok: {total} {unit}
          </Text>
          {selected ? (
            <>
              <Button variant="secondary" onClick={() => selected && navigate(`/produk/${selected.id}`)}>
                Lihat detail
              </Button>
              <Button variant="secondary" onClick={() => selected && navigate(`/produk/${selected.id}/ubah`)}>
                Ubah
              </Button>
              <Button className={selected && selected.quantity > 0 ? 'is-quiet' : undefined} variant="secondary" onClick={askDelete}>
                Hapus
              </Button>
            </>
          ) : null}
        </div>
        )}
      </Card>

      {dialog?.kind === 'blocked' ? (
        <Dialog
          title="Produk tidak dapat dihapus"
          body={`Stok ${stockLabel(dialog.item)} masih tersedia · Produk tidak dapat dihapus.`}
          cancelLabel="Tutup"
          confirmLabel="Kembali ke produk"
          onCancel={() => setDialog(null)}
          onConfirm={() => setDialog(null)}
        />
      ) : null}

      {dialog?.kind === 'confirm' ? (
        <Dialog
          title="Hapus produk?"
          body="Tindakan ini tidak dapat dibatalkan."
          detail={`${dialog.item.name} · ${dialog.item.sku} · ${stockLabel(dialog.item)}`}
          cancelLabel="Batal"
          confirmLabel="Hapus produk"
          onCancel={() => setDialog(null)}
          onConfirm={() => void confirmDelete(dialog.item)}
        />
      ) : null}

      {dialog?.kind === 'deleted' ? (
        <Dialog
          title={`${dialog.name} berhasil dihapus`}
          body="Produk dengan stok 0 UNIT telah dihapus."
          cancelLabel="Tutup"
          confirmLabel="Kembali ke produk"
          onCancel={() => setDialog(null)}
          onConfirm={() => setDialog(null)}
        />
      ) : null}
    </section>
  )
}
