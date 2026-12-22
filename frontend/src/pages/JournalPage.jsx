import { useCallback, useEffect, useState } from 'react'
import { api, errMsg } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { MOODS, JOURNAL_MAX, formatDate, todayKey } from '../lib/constants'
import { Heatmap, StatCard } from '../components/Charts'
import { Spinner } from '../components/Loading'
import Modal from '../components/Modal'

export default function JournalPage() {
  const { user, refresh } = useAuth()
  const toast = useToast()

  const [jstats, setJstats] = useState(null)
  const [entries, setEntries] = useState(null)
  const [month, setMonth] = useState(todayKey().slice(0, 7))

  const [text, setText] = useState('')
  const [mood, setMood] = useState(4)
  const [saving, setSaving] = useState(false)

  const [editing, setEditing] = useState(null) // { _id, text, mood }
  const [confirmDelete, setConfirmDelete] = useState(null)

  const loadAll = useCallback(async () => {
    try {
      const [s, e] = await Promise.all([api.get('/api/journal/stats'), api.get('/api/journal', { params: { month } })])
      setJstats(s.data)
      setEntries(e.data.items)
    } catch (err) {
      toast.error(errMsg(err, 'Could not load your journal'))
      setEntries([])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month])

  useEffect(() => {
    setEntries(null)
    loadAll()
  }, [loadAll])

  const shiftMonth = (delta) => {
    const [y, m] = month.split('-').map(Number)
    const d = new Date(y, m - 1 + delta, 1)
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }

  const saveToday = async (e) => {
    e.preventDefault()
    const t = text.trim()
    if (!t || saving) return
    setSaving(true)
    try {
      await api.post('/api/journal', { date: todayKey(), text: t, mood })
      setText('')
      toast.success('Entry saved — streak intact 🔥')
      await loadAll()
      refresh()
    } catch (err) {
      toast.error(errMsg(err, 'Could not save entry'))
    } finally {
      setSaving(false)
    }
  }

  const saveEdit = async () => {
    if (!editing || !editing.text.trim()) return
    try {
      await api.put(`/api/journal/${editing._id}`, { text: editing.text.trim(), mood: editing.mood })
      toast.success('Entry updated ✏️')
      setEditing(null)
      await loadAll()
    } catch (err) {
      toast.error(errMsg(err, 'Could not update entry'))
    }
  }

  const doDelete = async () => {
    try {
      await api.delete(`/api/journal/${confirmDelete._id}`)
      toast.success('Entry deleted')
      setConfirmDelete(null)
      await loadAll()
      refresh()
    } catch (err) {
      toast.error(errMsg(err, 'Could not delete entry'))
    }
  }

  const exportJournal = async (format) => {
    try {
      const res = await api.get('/api/journal/export', { params: { format }, responseType: 'blob' })
      const url = URL.createObjectURL(res.data)
      const a = document.createElement('a')
      a.href = url
      a.download = `gratitude-journal.${format === 'json' ? 'json' : 'md'}`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Journal exported 📥')
    } catch (err) {
      toast.error(errMsg(err, 'Export failed'))
    }
  }

  const todayEntry = entries?.find((e) => e.date === todayKey())
  const monthLabel = new Date(`${month}-01T12:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

  return (
    <div className="container fade-up">
      <header className="page-head">
        <h1>📔 Your Gratitude Journal</h1>
        <p>
          Private to you, {user?.username} — one line a day is enough to change a year.
        </p>
      </header>

      <div className="stats-strip">
        <StatCard icon="🔥" label="Current streak" value={jstats ? `${jstats.streak}d` : '…'} hint="consecutive days" accent="#fbbf24" />
        <StatCard icon="🏆" label="Longest streak" value={jstats ? `${jstats.longestStreak}d` : '…'} accent="#f472b6" />
        <StatCard icon="📖" label="Total entries" value={jstats ? jstats.total : '…'} accent="#a78bfa" />
        <StatCard
          icon="🌤️"
          label="Avg mood (30d)"
          value={jstats?.avgMood ? MOODS.find((m) => m.value === Math.round(jstats.avgMood))?.emoji || '🙂' : '—'}
          hint={jstats?.avgMood ? ` ${(Math.round(jstats.avgMood * 10) / 10).toFixed(1)}/5` : 'no data yet'}
          accent="#34d399"
        />
      </div>

      <section className="card panel">
        <h2>12-week rhythm</h2>
        <p className="muted panel-sub">Each square is a day — filled when you wrote</p>
        {jstats ? <Heatmap calendar={jstats.calendar} /> : <Spinner />}
        <div className="hm-legend muted">
          <span>less</span>
          <span className="hm-cell" />
          <span className="hm-cell level-3" />
          <span className="hm-cell level-4" />
          <span className="hm-cell level-5" />
          <span>more</span>
        </div>
      </section>

      <section className="card panel composer-journal">
        <h2>{todayEntry ? 'Today’s entry (already saved — you can rewrite it)' : 'Today’s entry'}</h2>
        <form onSubmit={saveToday}>
          <div className="mood-row" role="group" aria-label="How do you feel?">
            {MOODS.map((m) => (
              <button
                key={m.value}
                type="button"
                className={`mood-btn ${mood === m.value ? 'active' : ''}`}
                onClick={() => setMood(m.value)}
                title={m.label}
              >
                <span>{m.emoji}</span>
                <small>{m.label}</small>
              </button>
            ))}
          </div>
          <div className="textarea-wrapper">
            <textarea
              className="textarea"
              placeholder="Three things, one sentence, or a full page — whatever today needs…"
              value={text}
              maxLength={JOURNAL_MAX}
              onChange={(e) => setText(e.target.value)}
            />
            <span className={`char-counter ${text.length > JOURNAL_MAX - 200 ? 'near-limit' : ''}`}>
              {text.length}/{JOURNAL_MAX}
            </span>
          </div>
          <div className="form-actions">
            <span className="muted" style={{ fontSize: '.85rem' }}>
              Saved privately — only you can see it
            </span>
            <button className="btn btn-primary" disabled={saving || !text.trim()}>
              {saving ? 'Saving…' : todayEntry ? 'Update today ✨' : 'Save entry 🔥'}
            </button>
          </div>
        </form>
      </section>

      <section className="card panel">
        <div className="panel-head-row">
          <div>
            <h2>Entries</h2>
            <p className="muted panel-sub">{monthLabel}</p>
          </div>
          <div className="month-nav">
            <button className="btn btn-sm" onClick={() => shiftMonth(-1)} aria-label="Previous month">
              ←
            </button>
            <button className="btn btn-sm" onClick={() => shiftMonth(1)} aria-label="Next month">
              →
            </button>
          </div>
        </div>

        <div className="export-row">
          <button className="btn btn-sm" onClick={() => exportJournal('md')}>
            ⬇ Markdown
          </button>
          <button className="btn btn-sm" onClick={() => exportJournal('json')}>
            ⬇ JSON
          </button>
        </div>

        {entries === null ? (
          <Spinner />
        ) : entries.length === 0 ? (
          <div className="empty-state">
            <span className="emoji">🌱</span>
            No entries this month yet — future you will thank present you.
          </div>
        ) : (
          <ul className="entry-list">
            {entries.map((e) => {
              const m = MOODS.find((x) => x.value === e.mood) || MOODS[3]
              return (
                <li key={e._id} className="entry">
                  <div className="entry-date">
                    <span className="entry-emoji">{m.emoji}</span>
                    <div>
                      <strong>{new Date(`${e.date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</strong>
                      <span className="muted" style={{ display: 'block', fontSize: '.78rem' }}>
                        {m.label}
                      </span>
                    </div>
                  </div>
                  <p className="entry-text">{e.text}</p>
                  <div className="entry-actions">
                    <button className="action-btn" onClick={() => setEditing({ _id: e._id, text: e.text, mood: e.mood })}>
                      ✏️
                    </button>
                    <button className="action-btn danger" onClick={() => setConfirmDelete(e)}>
                      🗑️
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <Modal open={!!editing} title="Edit entry" onClose={() => setEditing(null)}>
        {editing && (
          <>
            <div className="mood-row" role="group">
              {MOODS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  className={`mood-btn ${editing.mood === m.value ? 'active' : ''}`}
                  onClick={() => setEditing((ed) => ({ ...ed, mood: m.value }))}
                >
                  <span>{m.emoji}</span>
                  <small>{m.label}</small>
                </button>
              ))}
            </div>
            <textarea
              className="textarea"
              value={editing.text}
              maxLength={JOURNAL_MAX}
              onChange={(e) => setEditing((ed) => ({ ...ed, text: e.target.value }))}
            />
            <div className="modal-actions">
              <button className="btn" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={saveEdit} disabled={!editing.text.trim()}>
                Save changes
              </button>
            </div>
          </>
        )}
      </Modal>

      <Modal open={!!confirmDelete} title="Delete this entry?" onClose={() => setConfirmDelete(null)} width={400}>
        <p className="muted" style={{ marginBottom: 18 }}>
          {confirmDelete && formatDate(`${confirmDelete.date}T12:00:00`)} — this can’t be undone.
        </p>
        <div className="modal-actions">
          <button className="btn" onClick={() => setConfirmDelete(null)}>
            Keep it
          </button>
          <button className="btn btn-danger" onClick={doDelete}>
            Delete
          </button>
        </div>
      </Modal>
    </div>
  )
}
