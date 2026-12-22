import { useEffect, useState } from 'react'
import { api, errMsg } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { COMMENT_MAX, timeAgo } from '../lib/constants'
import Avatar from './Avatar'
import { Spinner } from './Loading'

export default function CommentsPanel({ messageId, onCountChange }) {
  const { user } = useAuth()
  const toast = useToast()
  const [items, setItems] = useState(null)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    let alive = true
    api
      .get(`/api/messages/${messageId}/comments`)
      .then(({ data }) => alive && setItems(data.items))
      .catch((err) => {
        if (alive) {
          setItems([])
          toast.error(errMsg(err, 'Could not load comments'))
        }
      })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messageId])

  const submit = async (e) => {
    e.preventDefault()
    const t = text.trim()
    if (!t || sending) return
    setSending(true)
    try {
      const { data } = await api.post(`/api/messages/${messageId}/comments`, { text: t })
      setItems((list) => [...(list || []), data])
      setText('')
      onCountChange?.((items?.length || 0) + 1)
    } catch (err) {
      toast.error(errMsg(err, 'Could not post comment'))
    } finally {
      setSending(false)
    }
  }

  const remove = async (id) => {
    try {
      await api.delete(`/api/comments/${id}`)
      setItems((list) => (list || []).filter((c) => c._id !== id))
      onCountChange?.(Math.max(0, (items?.length || 1) - 1))
    } catch (err) {
      toast.error(errMsg(err, 'Could not delete comment'))
    }
  }

  return (
    <div className="comments-panel">
      {items === null ? (
        <Spinner />
      ) : items.length === 0 ? (
        <p className="muted comments-empty">No replies yet — be the first to send some warmth 💛</p>
      ) : (
        <ul className="comment-list">
          {items.map((c) => (
            <li key={c._id} className="comment">
              <Avatar name={c.name} size={30} />
              <div className="comment-body">
                <div className="comment-meta">
                  <strong>{c.name}</strong>
                  <span className="muted">{timeAgo(c.createdAt)}</span>
                  {c.isOwner && (
                    <button className="link-danger" onClick={() => remove(c._id)}>
                      delete
                    </button>
                  )}
                </div>
                <p>{c.text}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form className="comment-form" onSubmit={submit}>
        <input
          className="input"
          placeholder={user ? `Reply as ${user.username}…` : 'Reply as a grateful soul…'}
          value={text}
          maxLength={COMMENT_MAX}
          onChange={(e) => setText(e.target.value)}
        />
        <button className="btn btn-sm" type="submit" disabled={sending || !text.trim()}>
          Reply
        </button>
      </form>
    </div>
  )
}
