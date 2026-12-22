import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, errMsg } from '../lib/api'
import { useToast } from '../context/ToastContext'
import { auraOf, timeAgo, MESSAGE_MAX } from '../lib/constants'
import Avatar from './Avatar'
import CommentsPanel from './CommentsPanel'
import Modal from './Modal'

export default function MessageCard({ msg, onChanged }) {
  const toast = useToast()
  const aura = auraOf(msg.aura)
  const [liked, setLiked] = useState(!!msg.likedByMe)
  const [likes, setLikes] = useState(msg.likeCount || 0)
  const [showComments, setShowComments] = useState(false)
  const [commentCount, setCommentCount] = useState(msg.commentCount || 0)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(msg.text)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)

  const toggleLike = async () => {
    // optimistic
    const next = !liked
    setLiked(next)
    setLikes((n) => n + (next ? 1 : -1))
    try {
      const { data } = await api.post(`/api/messages/${msg._id}/like`)
      setLiked(data.liked)
      setLikes(data.likeCount)
    } catch (err) {
      setLiked(!next)
      setLikes((n) => n + (next ? -1 : 1))
      toast.error(errMsg(err, 'Could not send warmth'))
    }
  }

  const share = async () => {
    const url = `${window.location.origin}/?message=${msg._id}`
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Link copied to clipboard 🔗')
    } catch {
      toast.info(url)
    }
  }

  const saveEdit = async () => {
    const t = draft.trim()
    if (!t || t === msg.text) {
      setEditing(false)
      return
    }
    setBusy(true)
    try {
      const { data } = await api.put(`/api/messages/${msg._id}`, { text: t })
      setEditing(false)
      toast.success('Message updated ✨')
      onChanged?.(data)
    } catch (err) {
      toast.error(errMsg(err, 'Could not update message'))
    } finally {
      setBusy(false)
    }
  }

  const doDelete = async () => {
    setBusy(true)
    try {
      await api.delete(`/api/messages/${msg._id}`)
      toast.success('Message removed')
      onChanged?.(null)
    } catch (err) {
      toast.error(errMsg(err, 'Could not delete message'))
      setBusy(false)
    }
    setConfirmDelete(false)
  }

  return (
    <article
      className="message-card fade-up"
      style={{
        borderLeft: `4px solid ${aura.color}`,
        boxShadow: liked ? `0 8px 25px ${aura.glow}` : undefined,
      }}
    >
      <header className="card-top">
        <Avatar name={msg.name} aura={msg.aura} size={38} />
        <div className="card-who">
          {msg.userId ? (
            <Link to={`/u/${msg.name}`} className="card-author">
              {msg.name}
            </Link>
          ) : (
            <span className="card-author">{msg.name}</span>
          )}
          <span className="card-time">{timeAgo(msg.createdAt)}</span>
        </div>
        <span className="card-aura-tag" style={{ color: aura.color, background: aura.glow }}>
          {aura.emoji} {aura.label}
        </span>
      </header>

      {editing ? (
        <div className="edit-box">
          <textarea
            className="textarea"
            value={draft}
            maxLength={MESSAGE_MAX}
            autoFocus
            onChange={(e) => setDraft(e.target.value)}
          />
          <div className="edit-actions">
            <span className="muted char-inline">
              {draft.length}/{MESSAGE_MAX}
            </span>
            <button className="btn btn-sm" onClick={() => { setEditing(false); setDraft(msg.text) }}>
              Cancel
            </button>
            <button className="btn btn-primary btn-sm" disabled={busy || !draft.trim()} onClick={saveEdit}>
              Save
            </button>
          </div>
        </div>
      ) : (
        <p className="message-text">“{msg.text}”</p>
      )}

      <footer className="card-footer">
        <div className="card-actions">
          <button className={`action-btn ${liked ? 'liked' : ''}`} onClick={toggleLike} aria-pressed={liked}>
            {liked ? '💖' : '🤍'} {likes}
          </button>
          <button className="action-btn" onClick={() => setShowComments((s) => !s)}>
            💬 {commentCount}
          </button>
          <button className="action-btn" onClick={share} title="Copy link">
            🔗
          </button>
          {msg.isOwner && (
            <>
              <button className="action-btn" onClick={() => setEditing(true)} title="Edit">
                ✏️
              </button>
              <button className="action-btn danger" onClick={() => setConfirmDelete(true)} title="Delete">
                🗑️
              </button>
            </>
          )}
        </div>
      </footer>

      {showComments && (
        <CommentsPanel
          messageId={msg._id}
          onCountChange={(n) => setCommentCount(n)}
        />
      )}

      <Modal open={confirmDelete} title="Delete this message?" onClose={() => setConfirmDelete(false)} width={400}>
        <p className="muted" style={{ marginBottom: 18 }}>
          “{msg.text.slice(0, 120)}
          {msg.text.length > 120 ? '…' : ''}”
        </p>
        <div className="modal-actions">
          <button className="btn" onClick={() => setConfirmDelete(false)}>
            Keep it
          </button>
          <button className="btn btn-danger" disabled={busy} onClick={doDelete}>
            Delete forever
          </button>
        </div>
      </Modal>
    </article>
  )
}
