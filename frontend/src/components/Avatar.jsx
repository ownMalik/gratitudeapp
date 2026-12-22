import { auraOf } from '../lib/constants'

/** Soft aura-tinted initial avatar. */
export default function Avatar({ name = '?', aura = 'wonder', emoji, size = 40 }) {
  const a = auraOf(aura)
  const initial = (name || '?').trim().charAt(0).toUpperCase()
  return (
    <span
      className="avatar"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.4,
        background: emoji ? 'var(--bg-2)' : a.glow,
        border: `1px solid ${emoji ? 'var(--border)' : a.color}`,
      }}
      aria-hidden="true"
    >
      {emoji || initial}
    </span>
  )
}
