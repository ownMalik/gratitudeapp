import { auraOf } from '../lib/constants'

/** Gradient initial avatar tinted by aura. */
export default function Avatar({ name = '?', aura = 'wonder', emoji, size = 40 }) {
  const a = auraOf(aura)
  const initial = (name || '?').trim().charAt(0).toUpperCase()
  return (
    <span
      className="avatar"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: emoji ? 'var(--bg-elevated)' : `linear-gradient(135deg, ${a.color}, ${a.glow})`,
        border: `1.5px solid ${a.color}`,
      }}
      aria-hidden="true"
    >
      {emoji || initial}
    </span>
  )
}
