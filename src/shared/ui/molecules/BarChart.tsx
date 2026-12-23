import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  LinearScale,
  Tooltip,
  type Plugin,
} from 'chart.js'

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip)

type BarPoint = {
  label: string
  /** Full date for the tooltip title. Falls back to `label`. */
  title?: string
  value: number
  second?: number
}

type BarChartProps = {
  bars: BarPoint[]
  average: number
  averageLabel: string
  /** Series names, in the order of `value` then `second`. */
  legend?: string[]
}

const SERIES_COLORS = ['#12c09e', '#94a3b8']
const GRID = '#eef1f4'
const BASELINE = '#cbd5e1'
const AVERAGE_LINE = 'rgba(8, 127, 108, 0.85)'

const full = new Intl.NumberFormat('id-ID')
const compact = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 })

function cssVar(name: string, fallback: string) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

function tipRow(name: string, color: string, value: number) {
  const row = document.createElement('div')
  row.className = 'chart-tip-row'
  const label = document.createElement('span')
  label.className = 'chart-tip-name'
  const dot = document.createElement('span')
  dot.className = 'chart-tip-dot'
  dot.style.background = color
  label.append(dot, name)
  const amount = document.createElement('strong')
  amount.textContent = full.format(value)
  row.append(label, amount)
  return row
}

export function BarChart({ bars, average, averageLabel, legend = [] }: BarChartProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const chartRef = useRef<Chart<'bar'> | null>(null)
  const [hidden, setHidden] = useState<boolean[]>([false, false])
  const hiddenRef = useRef(hidden)
  const signature = useMemo(() => JSON.stringify({ bars, average, averageLabel, legend }), [bars, average, averageLabel, legend])

  const hasSecond = bars.some((bar) => bar.second !== undefined)
  const empty = !bars.some((bar) => bar.value > 0 || (bar.second ?? 0) > 0)
  const names = [legend[0] ?? 'Masuk', legend[1] ?? 'Keluar']

  useEffect(() => {
    const element = canvas.current
    const holder = frame.current
    if (!element || !holder) return

    const dense = bars.length > 10
    const step = dense ? Math.ceil(bars.length / 7) : 1
    const showLabel = (index: number) =>
      !dense || index === 0 || index === bars.length - 1 || (index % step === 0 && bars.length - 1 - index >= step)

    const max = Math.max(1, average, ...bars.flatMap((bar) => [bar.value, bar.second ?? 0]))
    const muted = cssVar('--text-muted', '#64748b')
    const softBg = cssVar('--soft-bg', '#e6f7ed')
    const softInk = cssVar('--soft-ink', '#0b7f6c')
    const fontFamily = cssVar('--font', 'sans-serif')
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const orNull = (value: number | undefined) => (value && value > 0 ? value : null)

    const tip = document.createElement('div')
    tip.className = 'chart-tip'
    tip.setAttribute('aria-hidden', 'true')
    holder.appendChild(tip)

    const hoverBand: Plugin<'bar'> = {
      id: 'hoverBand',
      beforeDatasetsDraw(chart) {
        const active = chart.getActiveElements()
        if (active.length === 0) return
        const { ctx, chartArea, scales } = chart
        const width = chartArea.width / Math.max(1, bars.length)
        const center = scales.x.getPixelForValue(active[0].index)
        ctx.save()
        ctx.fillStyle = 'rgba(14, 38, 46, 0.05)'
        ctx.beginPath()
        ctx.roundRect(center - width / 2, chartArea.top, width, chartArea.height, 6)
        ctx.fill()
        ctx.restore()
      },
    }

    const averageLine: Plugin<'bar'> = {
      id: 'averageLine',
      afterDatasetsDraw(chart) {
        if (empty || average <= 0) return
        const { ctx, chartArea, scales } = chart
        const y = Math.round(scales.y.getPixelForValue(average)) + 0.5
        ctx.save()
        ctx.strokeStyle = AVERAGE_LINE
        ctx.lineWidth = 1
        ctx.setLineDash([5, 4])
        ctx.beginPath()
        ctx.moveTo(chartArea.left, y)
        ctx.lineTo(chartArea.right, y)
        ctx.stroke()
        ctx.setLineDash([])

        ctx.font = `600 11px ${fontFamily}`
        const width = ctx.measureText(averageLabel).width + 14
        const height = 20
        const x = chartArea.right - width
        ctx.fillStyle = softBg
        ctx.beginPath()
        ctx.roundRect(x, y - height - 4, width, height, 6)
        ctx.fill()
        ctx.fillStyle = softInk
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(averageLabel, x + width / 2, y - height / 2 - 4 + 0.5)
        ctx.restore()
      },
    }

    // Bar width follows the column width: at most 28px (56px when alone), IN and OUT 3px apart.
    const sizing: Plugin<'bar'> = {
      id: 'sizing',
      resize(chart, args) {
        const column = Math.max(1, (args.size.width - 48) / Math.max(1, bars.length))
        const group = hasSecond ? Math.min(0.8, 62 / column) : Math.min(0.7, 56 / column)
        chart.data.datasets.forEach((dataset) => {
          dataset.categoryPercentage = group
          dataset.barPercentage = hasSecond ? 0.9 : 1
        })
      },
    }

    const series = [bars.map((bar) => orNull(bar.value)), bars.map((bar) => orNull(bar.second))]
    const chart = new Chart(element, {
      type: 'bar',
      data: {
        labels: bars.map((bar) => bar.label),
        datasets: series.slice(0, hasSecond ? 2 : 1).map((data, index) => ({
          data,
          backgroundColor: SERIES_COLORS[index],
          hoverBackgroundColor: SERIES_COLORS[index],
          borderRadius: 4,
          borderSkipped: 'start' as const,
          maxBarThickness: hasSecond ? 28 : 56,
          hidden: hiddenRef.current[index],
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: reduceMotion ? false : { duration: 350, easing: 'easeOutQuart' },
        events: ['mousemove', 'mouseout', 'click', 'touchstart', 'touchmove'],
        interaction: { mode: 'index', intersect: false, axis: 'x' },
        layout: { padding: { top: 8, right: 4 } },
        plugins: {
          legend: { display: false },
          tooltip: {
            enabled: false,
            external({ chart: source, tooltip }) {
              if (tooltip.opacity === 0 || tooltip.dataPoints.length === 0) {
                tip.classList.remove('is-visible')
                return
              }
              const index = tooltip.dataPoints[0].dataIndex
              const bar = bars[index]
              const visible = [!hiddenRef.current[0], !hiddenRef.current[1]]

              const title = document.createElement('div')
              title.className = 'chart-tip-title'
              title.textContent = bar.title ?? bar.label
              const rows: HTMLElement[] = [title]
              if (visible[0]) rows.push(tipRow(names[0], SERIES_COLORS[0], bar.value))
              if (hasSecond && visible[1]) rows.push(tipRow(names[1], SERIES_COLORS[1], bar.second ?? 0))
              if (hasSecond && visible[0] && visible[1]) {
                const total = document.createElement('div')
                total.className = 'chart-tip-total'
                const name = document.createElement('span')
                name.textContent = 'Total'
                const amount = document.createElement('strong')
                amount.textContent = full.format(bar.value + (bar.second ?? 0))
                total.append(name, amount)
                rows.push(total)
              }
              tip.replaceChildren(...rows)
              tip.classList.add('is-visible')

              const gap = 14
              const width = tip.offsetWidth
              let left = tooltip.caretX + gap
              if (left + width > holder.clientWidth - 4) left = tooltip.caretX - width - gap
              left = Math.max(4, left)
              tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(source.chartArea.top + 4)}px)`
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: {
              autoSkip: false,
              maxRotation: 0,
              minRotation: 0,
              padding: 10,
              callback: (_value, index) => (showLabel(index) ? bars[index]?.label ?? '' : ''),
              color: muted,
              font: { family: fontFamily, size: 11, weight: 500 },
            },
          },
          y: {
            beginAtZero: true,
            suggestedMax: empty ? 4 : max,
            grace: '8%',
            border: { display: false },
            grid: {
              drawTicks: false,
              color: (context) => (context.tick.value === 0 ? BASELINE : GRID),
            },
            ticks: {
              maxTicksLimit: 5,
              precision: 0,
              padding: 10,
              color: muted,
              font: { family: fontFamily, size: 11, weight: 500 },
              callback: (value) => (empty ? '' : compact.format(Number(value))),
            },
          },
        },
      },
      plugins: [sizing, hoverBand, averageLine],
    })
    chartRef.current = chart

    return () => {
      chart.destroy()
      tip.remove()
      chartRef.current = null
    }
    // `signature` captures every prop by value, so a new array with the same content does
    // not rebuild the chart. `empty`, `hasSecond` and `names` derive from those props.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])

  useEffect(() => {
    hiddenRef.current = hidden
    const chart = chartRef.current
    if (!chart) return
    hidden.forEach((off, index) => {
      if (chart.data.datasets[index]) chart.setDatasetVisibility(index, !off)
    })
    chart.update()
  }, [hidden])

  function toggle(index: number) {
    setHidden((current) => {
      const next = current.map((off, i) => (i === index ? !off : off))
      const visibleCount = next.slice(0, hasSecond ? 2 : 1).filter((off) => !off).length
      return visibleCount === 0 ? current : next
    })
  }

  return (
    <div className="chart">
      <ul className="chart-legend">
        {names.slice(0, hasSecond ? 2 : 1).map((name, index) => (
          <li key={name}>
            <button
              type="button"
              className={hidden[index] ? 'chart-legend-item is-off' : 'chart-legend-item'}
              aria-pressed={!hidden[index]}
              onClick={() => toggle(index)}
            >
              <span className="chart-legend-dot" style={{ background: SERIES_COLORS[index] }} />
              {name}
            </button>
          </li>
        ))}
      </ul>
      <div className="chart-frame" ref={frame}>
        <canvas ref={canvas} aria-hidden="true" />
        {empty ? <p className="chart-empty">Belum ada pergerakan stok pada periode ini.</p> : null}
      </div>
      <table className="sr-only">
        <caption>{averageLabel}</caption>
        <thead>
          <tr>
            <th scope="col">Tanggal</th>
            <th scope="col">{names[0]}</th>
            {hasSecond ? <th scope="col">{names[1]}</th> : null}
          </tr>
        </thead>
        <tbody>
          {bars.map((bar) => (
            <tr key={bar.label}>
              <th scope="row">{bar.title ?? bar.label}</th>
              <td>{bar.value}</td>
              {hasSecond ? <td>{bar.second ?? 0}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
