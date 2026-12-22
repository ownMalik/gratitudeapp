export function Spinner({ label }) {
  return (
    <div className="center" style={{ flexDirection: 'column', gap: 12, padding: '3rem 0' }}>
      <div className="spinner" />
      {label && <span className="muted">{label}</span>}
    </div>
  )
}

export function SkeletonCard() {
  return (
    <div className="message-card skeleton-card" aria-hidden="true">
      <div className="sk-row">
        <span className="sk sk-avatar" />
        <span className="sk sk-name" />
      </div>
      <span className="sk sk-line" />
      <span className="sk sk-line short" />
      <span className="sk sk-actions" />
    </div>
  )
}
