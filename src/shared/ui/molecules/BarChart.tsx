import { useEffect, useMemo, useRef } from 'react'
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  LinearScale,
  type Plugin,
} from 'chart.js'
import { Text } from '../atoms/Text.tsx'

Chart.register(BarController, BarElement, CategoryScale, LinearScale)

type BarPoint = {
  label: string
  value: number
  second?: number
  peak?: boolean
}

type BarChartProps = {
  bars: BarPoint[]
  average: number
  averageLabel: string
  rangeLabel: string
  legend?: string[]
}

const FIRST_BAR = '#f2f3ee'
const PEAK_BAR = '#12c09e'
const SECOND_BAR = '#cfd3c8'
const AVERAGE_LINE = '#087f6c'
const PEAK_VALUE = '#098d79'
const PLOT_TOP = 42
const AXIS_PAD = 14
// Canvas bleeds 16px into the card margin (see .dash-plot) so the first and last
// labels are never clipped; the plot itself keeps the old left/right edges.
const EDGE_PAD = 16

function cssVar(name: string, fallback: string) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

export function BarChart({ bars, average, averageLabel, rangeLabel, legend }: BarChartProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const signature = useMemo(() => JSON.stringify({ bars, average, averageLabel }), [bars, average, averageLabel])

  useEffect(() => {
    const element = canvas.current
    if (!element) return

    const dense = bars.length > 10
    const hasSecond = bars.some((bar) => bar.second !== undefined)
    const step = dense ? Math.ceil(bars.length / 7) : 1
    const showLabel = (index: number) =>
      !dense || index === 0 || index === bars.length - 1 || (index % step === 0 && bars.length - 1 - index >= step)

    const max = Math.max(1, average, ...bars.flatMap((bar) => [bar.value, bar.second ?? 0]))
    const muted = cssVar('--text-muted', '#64748b')
    const ink = cssVar('--ink', '#0e262e')
    const fontFamily = cssVar('--font', 'sans-serif')
    const orNull = (value: number | undefined) => (value && value > 0 ? value : null)

    const averageLine: Plugin<'bar'> = {
      id: 'averageLine',
      afterDatasetsDraw(chart) {
        const { ctx, chartArea, scales } = chart
        const y = scales.y.getPixelForValue(average)
        ctx.save()
        ctx.strokeStyle = AVERAGE_LINE
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(chartArea.left, Math.round(y) + 0.5)
        ctx.lineTo(chartArea.right, Math.round(y) + 0.5)
        ctx.stroke()

        ctx.font = `600 10px ${fontFamily}`
        const width = ctx.measureText(averageLabel).width + 12
        const height = 16
        const x = chartArea.right - width
        ctx.fillStyle = AVERAGE_LINE
        ctx.beginPath()
        ctx.roundRect(x, y - height, width, height, 4)
        ctx.fill()
        ctx.fillStyle = '#ffffff'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(averageLabel, x + width / 2, y - height / 2 + 0.5)
        ctx.restore()
      },
    }

    const valueLabels: Plugin<'bar'> = {
      id: 'valueLabels',
      afterDatasetsDraw(chart) {
        if (dense) return
        const { ctx, chartArea, scales } = chart
        ctx.save()
        ctx.textAlign = 'center'
        ctx.textBaseline = 'bottom'
        bars.forEach((bar, index) => {
          ctx.font = `600 11px ${fontFamily}`
          ctx.fillStyle = bar.peak ? PEAK_VALUE : muted
          const text = bar.second === undefined ? String(bar.value) : `${bar.value}/${bar.second}`
          ctx.fillText(text, scales.x.getPixelForValue(index), chartArea.top - 6)
        })
        ctx.restore()
      },
    }

    // Bar width follows the column width, like the old CSS layout: a bar is at most 28px
    // (56px when alone), IN and OUT sit 3px apart, and narrow plots shrink the bars.
    const sizing: Plugin<'bar'> = {
      id: 'sizing',
      resize(chart, args) {
        const column = args.size.width / Math.max(1, bars.length)
        const group = hasSecond ? Math.min(0.94, 62 / column) : Math.min(0.78, 56 / column)
        chart.data.datasets.forEach((dataset) => {
          dataset.categoryPercentage = group
          dataset.barPercentage = hasSecond ? 0.9 : 1
        })
      },
    }

    const radius = { topLeft: 8, topRight: 8, bottomLeft: 4, bottomRight: 4 }
    const thickness = hasSecond ? 28 : 56

    const chart = new Chart(element, {
      type: 'bar',
      data: {
        labels: bars.map((bar) => bar.label),
        datasets: [
          {
            data: bars.map((bar) => orNull(bar.value)),
            backgroundColor: bars.map((bar) => (bar.peak ? PEAK_BAR : FIRST_BAR)),
            borderRadius: radius,
            borderSkipped: false,
            maxBarThickness: thickness,
          },
          ...(hasSecond
            ? [
                {
                  data: bars.map((bar) => orNull(bar.second)),
                  backgroundColor: SECOND_BAR,
                  borderRadius: radius,
                  borderSkipped: false as const,
                  maxBarThickness: thickness,
                },
              ]
            : []),
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        events: [],
        layout: { padding: { top: PLOT_TOP, left: EDGE_PAD, right: EDGE_PAD } },
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            // Keep the first and last labels over their own column instead of letting
            // Chart.js shrink the plot to fit them.
            afterFit(scale) {
              scale.paddingLeft = 0
              scale.paddingRight = 0
            },
            ticks: {
              autoSkip: false,
              maxRotation: 0,
              minRotation: 0,
              padding: AXIS_PAD,
                            callback: (_value, index) => (showLabel(index) ? bars[index]?.label ?? '' : ''),
              color: (context) => (bars[context.index]?.peak ? ink : muted),
              font: (context) => ({
                family: fontFamily,
                size: 11,
                weight: bars[context.index]?.peak ? 700 : 600,
              }),
            },
          },
          y: { display: false, min: 0, max },
        },
      },
      plugins: [sizing, averageLine, valueLabels],
    })

    return () => chart.destroy()
    // `signature` captures bars, average and averageLabel by value, so a new array with
    // the same content does not rebuild the chart.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])

  return (
    <>
      <div className="dash-plot">
        <canvas ref={canvas} role="img" aria-label={averageLabel} />
      </div>
      <footer className="dash-plot-foot">
        <Text as="span">{rangeLabel}</Text>
        <Text as="span">{legend ? legend.join(' · ') : ''}</Text>
      </footer>
    </>
  )
}
