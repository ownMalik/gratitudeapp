import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api, errMsg } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { AVATAR_CHOICES } from '../lib/constants'
import MessageCard from '../components/MessageCard'
import { Spinner, SkeletonCard } from '../components/Loading'
import { StatCard } from '../components/Charts'
import Modal from '../components/Modal'

export default function ProfilePage() {
  const { username } = useParams()
  const { user, refresh, updateProfile } = useAuth()
  const toast = useToast()

  const [data, setData] = useState(null)
  const [notFound, setNotFound] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [bio, setBio] = useState('')
  const [avatar, setAvatar] = useState('✨')
  const [saving, setSaving] = useState(false)

  const isMe = user && data && user.username === data.user.username

  useEffect(() => {
    let alive = true
    setData(null)
    setNotFound(false)
    api
      .get(`/api/users/${encodeURIComponent(username)}`)
      .then(({ data }) => {
        if (!alive) return
        setData(data)
        setBio(data.user.bio || '')
        setAvatar(data.user.avatar || '✨')
      })
      .catch((err) => {
        if (!alive) return
        if (err.response?.status === 404) setNotFound(true)
        else toast.error(errMsg(err, 'Could not load profile'))
      })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username])

  const saveProfile = async () => {
    setSaving(true)
    const res = await updateProfile({ bio, avatar })
    setSaving(false)
    if (res.ok) {
      toast.success('Profile updated ✨')
      setEditOpen(false)
      refresh()
      setData((d) => (d ? { ...d, user: { ...d.user, bio, avatar } } : d))
    } else {
      toast.error(res.error)
    }
  }

  const onMessageChanged = (originalId) => (updated) => {
    setData((d) => {
      if (!d) return d
      if (updated === null) return { ...d, messages: d.messages.filter((m) => m._id !== originalId) }
      return { ...d, messages: d.messages.map((m) => (m._id === originalId ? { ...m, ...updated } : m)) }
    })
  }

  if (notFound)
    return (
      <div className="container fade-up">
        <div className="empty-state" style={{ marginTop: '3rem' }}>
          <span className="emoji">🛸</span>
          No stargazer named “{username}” was found.
        </div>
      </div>
    )

  if (!data) return <Spinner label="Finding this soul…" />

  const { user: profile, stats, messages } = data

  return (
    <div className="container fade-up">
      <header className="profile-head card">
        <span className="profile-avatar">{profile.avatar || '✨'}</span>
        <div className="profile-id">
          <h1>{profile.username}</h1>
          <p className="muted">{profile.bio || 'This soul hasn’t written a bio yet.'}</p>
          <span className="muted" style={{ fontSize: '.84rem' }}>
            Joined {new Date(profile.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
          </span>
        </div>
        {isMe && (
          <button className="btn btn-sm" onClick={() => setEditOpen(true)}>
            ✏️ Edit profile
          </button>
        )}
      </header>

      <div className="stats-strip">
        <StatCard icon="📝" label="Messages" value={stats.posts} accent="#fbbf24" />
        <StatCard icon="💖" label="Likes received" value={stats.likesReceived} accent="#f472b6" />
        <StatCard icon="💬" label="Replies received" value={stats.commentsReceived} accent="#a78bfa" />
      </div>

      <h2 className="section-title">{isMe ? 'Your messages' : `Messages from ${profile.username}`}</h2>
      <div className="message-feed">
        {messages.length === 0 ? (
          <div className="empty-state">
            <span className="emoji">🌱</span>
            No messages yet — head to the wall and share one.
          </div>
        ) : (
          messages.map((m) => <MessageCard key={m._id} msg={m} onChanged={onMessageChanged(m._id)} />)
        )}
      </div>

      <Modal open={editOpen} title="Edit profile" onClose={() => setEditOpen(false)}>
        <label className="field">
          <span>Avatar</span>
          <div className="avatar-picker">
            {AVATAR_CHOICES.map((a) => (
              <button
                key={a}
                type="button"
                className={`avatar-choice ${avatar === a ? 'active' : ''}`}
                onClick={() => setAvatar(a)}
              >
                {a}
              </button>
            ))}
          </div>
        </label>
        <label className="field">
          <span>Bio</span>
          <textarea
            className="textarea"
            style={{ minHeight: 80 }}
            value={bio}
            maxLength={160}
            placeholder="A line about you…"
            onChange={(e) => setBio(e.target.value)}
          />
          <span className="muted" style={{ fontSize: '.8rem' }}>
            {bio.length}/160
          </span>
        </label>
        <div className="modal-actions">
          <button className="btn" onClick={() => setEditOpen(false)}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={saving} onClick={saveProfile}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </Modal>
    </div>
  )
}
