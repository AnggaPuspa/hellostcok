import { Text } from '../atoms/Text.tsx'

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

export function BarChart({ bars, average, averageLabel, rangeLabel, legend }: BarChartProps) {
  const max = Math.max(1, average, ...bars.flatMap((bar) => [bar.value, bar.second ?? 0]))
  const percent = (value: number) => (value / max) * 100
  const dense = bars.length > 10
  const step = dense ? Math.ceil(bars.length / 7) : 1
  const showLabel = (index: number) =>
    !dense || index === 0 || index === bars.length - 1 || (index % step === 0 && bars.length - 1 - index >= step)

  return (
    <>
      <div className={dense ? 'dash-plot is-dense' : 'dash-plot'} role="img" aria-label={averageLabel}>
        <div className="dash-avg" style={{ bottom: `calc(28px + ${percent(average)} * var(--plot) / 100)` }}>
          <Text as="span">{averageLabel}</Text>
        </div>
        {bars.map((bar, index) => (
          <div key={bar.label} className="dash-col">
            <Text as="span" className={bar.peak ? 'is-peak' : undefined}>
              {bar.second === undefined ? bar.value : `${bar.value}/${bar.second}`}
            </Text>
            <div className="dash-bars">
              <div className={bar.peak ? 'dash-bar is-peak' : 'dash-bar'} style={{ height: `calc(${percent(bar.value)} * var(--plot) / 100)` }} />
              {bar.second === undefined ? null : (
                <div className="dash-bar is-second" style={{ height: `calc(${percent(bar.second)} * var(--plot) / 100)` }} />
              )}
            </div>
            <Text as="span" className={bar.peak ? 'dash-month is-peak' : 'dash-month'}>{showLabel(index) ? bar.label : ''}</Text>
          </div>
        ))}
      </div>
      <footer className="dash-plot-foot">
        <Text as="span">{rangeLabel}</Text>
        <Text as="span">{legend ? legend.join(' · ') : ''}</Text>
      </footer>
    </>
  )
}
