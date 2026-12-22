/** Shared constants: auras, prompts, moods, time helpers. */

export const AURAS = [
  { id: 'joy', label: 'Pure Joy', emoji: '☀️', color: '#fbbf24', glow: 'rgba(251, 191, 36, 0.35)' },
  { id: 'love', label: 'Warm Love', emoji: '💖', color: '#f472b6', glow: 'rgba(244, 114, 182, 0.35)' },
  { id: 'peace', label: 'Deep Peace', emoji: '🌿', color: '#34d399', glow: 'rgba(52, 211, 153, 0.35)' },
  { id: 'wonder', label: 'Cosmic Wonder', emoji: '🔮', color: '#a78bfa', glow: 'rgba(167, 139, 250, 0.35)' },
]

export const auraOf = (id) => AURAS.find((a) => a.id === id) || AURAS[3]

export const PROMPTS = [
  'A small moment that made me smile today...',
  'Someone who made my life a little easier recently...',
  'Something in nature or my surroundings I appreciate...',
  'A challenge that helped me grow stronger...',
  "A simple comfort I'm enjoying right now...",
  'A kind word someone said that I still carry with me...',
  'Something about my health I am thankful for...',
  'A place that always makes me feel at peace...',
  'A skill I have that I once had to work hard for...',
  'Something that went wrong that turned out okay...',
]

export const MOODS = [
  { value: 1, emoji: '😞', label: 'Heavy' },
  { value: 2, emoji: '😟', label: 'Tender' },
  { value: 3, emoji: '😐', label: 'Steady' },
  { value: 4, emoji: '🙂', label: 'Content' },
  { value: 5, emoji: '😄', label: 'Radiant' },
]

export const moodOf = (v) => MOODS.find((m) => m.value === Number(v)) || MOODS[3]

export const MESSAGE_MAX = 280
export const COMMENT_MAX = 400
export const JOURNAL_MAX = 2000

export function timeAgo(dateLike) {
  const then = new Date(dateLike).getTime()
  const secs = Math.max(1, Math.floor((Date.now() - then) / 1000))
  if (secs < 60) return 'just now'
  const mins = Math.floor(secs / 60)
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  const weeks = Math.floor(days / 7)
  if (weeks < 5) return `${weeks}w ago`
  return new Date(dateLike).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export function formatDate(dateLike) {
  return new Date(dateLike).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

export function todayKey() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const AVATAR_CHOICES = ['✨', '🌟', '🌸', '🌿', '💫', '🕊️', '🌙', '☀️', '🦋', '🌊', '🔥', '🌈']
