import { AURAS, MOODS } from '../lib/constants'

/** Donut chart of aura distribution. */
export function DonutChart({ data }) {
  const total = Object.values(data || {}).reduce((s, n) => s + n, 0)
  const size = 170
  const stroke = 26
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r

  let offset = 0
  const segments = AURAS.map((a) => {
    const value = data?.[a.id] || 0
    const frac = total ? value / total : 0
    const seg = { ...a, value, frac, dash: `${frac * c} ${c}`, offset: -offset * c }
    offset += frac
    return seg
  })

  return (
    <div className="donut-wrap">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Aura distribution">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border)" strokeWidth={stroke} />
        {segments.map((s) =>
          s.value > 0 ? (
            <circle
              key={s.id}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth={stroke}
              strokeDasharray={s.dash}
              strokeDashoffset={s.offset}
              strokeLinecap="butt"
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            >
              <title>{`${s.label}: ${s.value}`}</title>
            </circle>
          ) : null,
        )}
      </svg>
      <div className="donut-center">
        <strong>{total}</strong>
        <span className="muted">messages</span>
      </div>
      <ul className="donut-legend">
        {segments.map((s) => (
          <li key={s.id}>
            <span className="dot" style={{ background: s.color }} />
            {s.emoji} {s.label}
            <b>{s.value}</b>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Simple bar chart for the 7-day trend. */
export function BarChart({ data }) {
  const max = Math.max(1, ...(data || []).map((d) => d.count))
  return (
    <div className="barchart" role="img" aria-label="Messages per day, last 7 days">
      {(data || []).map((d) => {
        const day = new Date(`${d.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' })
        return (
          <div key={d.date} className="bar-col" title={`${d.date}: ${d.count} messages`}>
            <span className="bar-value">{d.count}</span>
            <div className="bar-track">
              <div
                className="bar-fill"
                style={{ height: `${Math.max(6, (d.count / max) * 100)}%` }}
              />
            </div>
            <span className="bar-label">{day}</span>
          </div>
        )
      })}
    </div>
  )
}

/** Journal contribution heatmap (84 days). */
export function Heatmap({ calendar }) {
  const cells = calendar || []
  return (
    <div className="heatmap" role="img" aria-label="Journal activity, last 12 weeks">
      {cells.map((cell) => {
        const mood = cell.mood || 0
        const cls = cell.hasEntry ? `hm level-${mood}` : ''
        const label = cell.hasEntry
          ? `${cell.date} — ${MOODS.find((m) => m.value === mood)?.label || 'entry'}`
          : `${cell.date} — no entry`
        return <span key={cell.date} className={`hm-cell ${cls}`} title={label} />
      })}
    </div>
  )
}

export function StatCard({ icon, label, value, hint, accent = 'var(--accent)' }) {
  return (
    <div className="stat-card card">
      <span className="stat-icon" style={{ background: `${accent}22`, color: accent }}>
        {icon}
      </span>
      <div>
        <strong className="stat-value">{value}</strong>
        <span className="stat-label">{label}</span>
        {hint && <span className="stat-hint muted">{hint}</span>}
      </div>
    </div>
  )
}
