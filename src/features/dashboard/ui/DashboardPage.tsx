import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { getSession } from '@/features/auth/model/session.ts'
import { Button } from '@/shared/ui/atoms/Button.tsx'
import { Chip } from '@/shared/ui/atoms/Chip.tsx'
import { Text } from '@/shared/ui/atoms/Text.tsx'
import { TextField } from '@/shared/ui/atoms/TextField.tsx'
import { Pill } from '@/shared/ui/atoms/Pill.tsx'
import { periodOptions, type PeriodRange } from '@/shared/api/time-range.ts'
import { canAccessPath, ownerReadOnlyLabel, ownerReadOnlyNote, ownerReportAction, roleTitle } from '@/shared/ui/layout/nav.ts'
import { BarChart } from '@/shared/ui/molecules/BarChart.tsx'
import { EmptyState } from '@/shared/ui/molecules/EmptyState.tsx'
import { HistoryList } from '@/shared/ui/molecules/HistoryList.tsx'
import { Metric } from '@/shared/ui/molecules/Metric.tsx'
import { PageHeader } from '@/shared/ui/molecules/PageHeader.tsx'
import { Panel } from '@/shared/ui/molecules/Panel.tsx'
import { StageTabs } from '@/shared/ui/molecules/StageTabs.tsx'
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@/shared/ui/molecules/Table.tsx'
import { useToast } from '@/shared/ui/toast/ToastProvider.tsx'
import { failureText } from '@/shared/ui/toast/failure.ts'
import { SubscriptionBanner } from '@/features/billing/ui/SubscriptionBanner.tsx'
import { getDashboard } from '../api/dashboard.api.ts'
import type { DashboardPanelRows, DashboardView } from '../model/dashboard.types.ts'

const periodIds = periodOptions.map((item) => item.id)
const isoDay = /^\d{4}-\d{2}-\d{2}$/

function RankTable({ panel, unit }: { panel: DashboardPanelRows; unit: string }) {
  if (panel.rows.length === 0) return <EmptyState title={panel.empty} />
  return (
    <div className="dash-rank">
      <Table caption={panel.title}>
        <TableHeader>
          <TableHeaderCell>Produk</TableHeaderCell>
          <TableHeaderCell>{unit}</TableHeaderCell>
        </TableHeader>
        <TableBody>
          {panel.rows.map((row) => (
            <TableRow key={row.sku}>
              <TableCell>{row.name} · {row.sku}</TableCell>
              <TableCell>{row.qty}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export function DashboardPage() {
  const session = getSession()
  const navigate = useNavigate()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [dashboard, setDashboard] = useState<DashboardView | null>(null)
  const isOwner = session?.role === 'pemilik'
  const isStaff = session?.role === 'petugas'
  const greetName = isOwner && session ? roleTitle[session.role] : (session?.name ?? '')

  const rawRange = params.get('periode') as PeriodRange | null
  const range: PeriodRange = rawRange && periodIds.includes(rawRange) ? rawRange : 'today'
  const from = isoDay.test(params.get('from') ?? '') ? (params.get('from') as string) : ''
  const to = isoDay.test(params.get('to') ?? '') ? (params.get('to') as string) : ''
  const customReady = range !== 'custom' || (from !== '' && to !== '' && from <= to)
  const [draftFrom, setDraftFrom] = useState(from)
  const [draftTo, setDraftTo] = useState(to)
  const role = session?.role
  const canOpen = useMemo(() => (path: string) => (role ? canAccessPath(role, path) : false), [role])

  function selectRange(next: string) {
    const nextParams = new URLSearchParams()
    if (next !== 'today') nextParams.set('periode', next)
    if (next === 'custom' && draftFrom && draftTo) {
      nextParams.set('from', draftFrom)
      nextParams.set('to', draftTo)
    }
    setParams(nextParams, { replace: true })
  }

  function applyCustom() {
    setParams({ periode: 'custom', from: draftFrom, to: draftTo }, { replace: true })
  }

  useEffect(() => {
    if (!customReady) return
    let active = true
    getDashboard({ range, from, to }, canOpen)
      .then((data) => {
        if (active) setDashboard(data)
      })
      .catch((error: unknown) => {
        if (!active) return
        setDashboard(null)
        toast.error('Dashboard gagal dimuat.', failureText(error, 'Server tidak menjawab.'))
      })
    return () => {
      active = false
    }
  }, [range, from, to, customReady, canOpen, toast])

  const periodFilter = (
    <div className="dash-period">
      <StageTabs value={range} onChange={selectRange} stages={periodOptions.map((item) => ({ id: item.id, label: item.label }))} />
      {range === 'custom' ? (
        <div className="dash-period-custom">
          <TextField label="Dari" name="dash-from" type="date" value={draftFrom} max={draftTo || undefined} onChange={(event) => setDraftFrom(event.target.value)} />
          <TextField label="Sampai" name="dash-to" type="date" value={draftTo} min={draftFrom || undefined} onChange={(event) => setDraftTo(event.target.value)} />
          <Button disabled={!draftFrom || !draftTo || draftFrom > draftTo} onClick={applyCustom}>
            Terapkan
          </Button>
        </div>
      ) : null}
    </div>
  )

  if (!dashboard) {
    return (
      <section className="dash-page">
        <PageHeader section="Dashboard" />
        {periodFilter}
        {range === 'custom' && !customReady ? <EmptyState title="Pilih tanggal awal dan akhir." body="Periode kustom butuh dua tanggal." /> : null}
      </section>
    )
  }

  return (
    <section className="dash-page">
      <PageHeader
        section={dashboard.section}
        detail={`${dashboard.greetedAt} · selamat datang, ${greetName}`}
        aside={
          isOwner ? (
            <div className="dash-owner">
              <div className="dash-owner-actions">
                <Pill tone="up">{ownerReadOnlyLabel}</Pill>
                <Button variant="secondary" onClick={() => navigate('/laporan')}>
                  {ownerReportAction}
                </Button>
              </div>
              <Text className="dash-owner-note">{ownerReadOnlyNote}</Text>
            </div>
          ) : undefined
        }
      />

      <SubscriptionBanner />

      {periodFilter}

      <Panel title={dashboard.summary.title} meta={dashboard.summary.meta} aside={<Chip>{dashboard.summary.chip}</Chip>}>
        {dashboard.isEmpty ? (
          <EmptyState
            title={`Belum ada transaksi ${dashboard.summary.chip.toLowerCase()}`}
            body="Angka akan muncul setelah ada penerimaan, penjualan, atau koreksi stok."
            action={
              isOwner ? undefined : (
                <Button onClick={() => navigate(isStaff ? '/penerimaan/baru' : '/produk')}>
                  {isStaff ? 'Catat penerimaan' : 'Lihat produk'}
                </Button>
              )
            }
          />
        ) : (
          <div className="dash-metrics">
            {dashboard.summary.metrics.map((item) => (
              <Metric key={item.label} {...item} />
            ))}
          </div>
        )}
      </Panel>

      <div className="dash-split">
        <Panel
          title={dashboard.performance.title}
          meta={dashboard.performance.range}
          aside={
            <div className="dash-score">
              <Text className="dash-figure">{dashboard.performance.score}</Text>
              <Pill tone="up">{dashboard.performance.scoreLabel}</Pill>
            </div>
          }
        >
          <BarChart
            bars={dashboard.performance.bars}
            average={dashboard.performance.average}
            averageLabel={dashboard.performance.averageLabel}
            rangeLabel={dashboard.performance.range}
            legend={dashboard.performance.legend}
          />
        </Panel>

        <Panel title={dashboard.history.title} meta={dashboard.history.meta}>
          {dashboard.history.items.length === 0 ? (
            <EmptyState title="Belum ada aktivitas" body="Transaksi terbaru akan tampil di sini." />
          ) : (
            <HistoryList
              items={dashboard.history.items.map(({ href, ...item }) => ({
                ...item,
                onOpen: href ? () => navigate(href) : undefined,
              }))}
            />
          )}
        </Panel>
      </div>

      <div className="dash-pair">
        <Panel title={dashboard.lowStock.title} meta={dashboard.lowStock.meta}>
          <RankTable panel={dashboard.lowStock} unit="Stok" />
        </Panel>
        <Panel title={dashboard.topProducts.title} meta={dashboard.topProducts.meta}>
          <RankTable panel={dashboard.topProducts} unit="Terjual" />
        </Panel>
      </div>
    </section>
  )
}
