import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, errMsg } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { AURAS, PROMPTS, MESSAGE_MAX } from '../lib/constants'

export default function MessageComposer({ onPosted }) {
  const { user } = useAuth()
  const toast = useToast()
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const [aura, setAura] = useState(AURAS[0].id)
  const [promptIndex, setPromptIndex] = useState(0)
  const [sending, setSending] = useState(false)
  const [bursts, setBursts] = useState([])

  const selected = AURAS.find((a) => a.id === aura) || AURAS[0]

  const burst = () => {
    const sparks = Array.from({ length: 16 }, (_, i) => ({
      id: Date.now() + i,
      left: 10 + Math.random() * 80,
      emoji: ['✨', '🌟', '💫', '💛', '🌸'][Math.floor(Math.random() * 5)],
      delay: Math.random() * 0.35,
    }))
    setBursts(sparks)
    setTimeout(() => setBursts([]), 2100)
  }

  const submit = async (e) => {
    e.preventDefault()
    const t = text.trim()
    if (!t || sending) return
    setSending(true)
    try {
      await api.post('/api/messages', {
        name: user ? undefined : name.trim() || 'Anonymous Soul',
        text: t,
        aura,
      })
      setText('')
      burst()
      toast.success('Your gratitude is glowing in the cosmos 🌌')
      onPosted?.()
    } catch (err) {
      toast.error(errMsg(err, 'Could not send your message'))
    } finally {
      setSending(false)
    }
  }

  return (
    <form
      className="gratitude-form card fade-up"
      onSubmit={submit}
      style={{ borderColor: selected.color, boxShadow: `0 12px 40px ${selected.glow}` }}
    >
      <div className="burst-layer">
        {bursts.map((b) => (
          <span key={b.id} className="floating-sparkle" style={{ left: `${b.left}%`, animationDelay: `${b.delay}s` }}>
            {b.emoji}
          </span>
        ))}
      </div>

      <div className="composer-head">
        <h2>Share your gratitude</h2>
        {user ? (
          <span className="badge" style={{ background: 'rgba(52,211,153,.15)', color: '#34d399' }}>
            posting as {user.username}
          </span>
        ) : (
          <span className="badge" style={{ background: 'var(--bg-elevated)', color: 'var(--text-3)' }}>
            guest mode · <Link to="/register">create an account</Link> for a profile & journal
          </span>
        )}
      </div>

      {!user && (
        <input
          className="input"
          placeholder="Your name (or stay anonymous)"
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
        />
      )}

      <div className="textarea-wrapper">
        <textarea
          className="textarea"
          placeholder={PROMPTS[promptIndex]}
          value={text}
          maxLength={MESSAGE_MAX}
          required
          onChange={(e) => setText(e.target.value)}
        />
        <span className={`char-counter ${text.length > MESSAGE_MAX - 30 ? 'near-limit' : ''}`}>
          {text.length}/{MESSAGE_MAX}
        </span>
      </div>

      <div className="composer-foot">
        <div className="aura-pills" role="group" aria-label="Choose your feeling">
          {AURAS.map((a) => (
            <button
              key={a.id}
              type="button"
              className={`aura-pill ${aura === a.id ? 'active' : ''}`}
              style={{ '--aura-color': a.color, '--aura-glow': a.glow }}
              onClick={() => setAura(a.id)}
            >
              {a.emoji} {a.label}
            </button>
          ))}
          <button
            type="button"
            className="aura-pill inspire"
            title="Get a gratitude prompt"
            onClick={() => setPromptIndex((i) => (i + 1) % PROMPTS.length)}
          >
            💡 Inspire me
          </button>
        </div>

        <button type="submit" className="btn btn-primary" disabled={sending || !text.trim()}>
          {sending ? 'Releasing… 🌠' : 'Release to the Universe 🚀'}
        </button>
      </div>
    </form>
  )
}
