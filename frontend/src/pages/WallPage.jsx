import { useCallback, useEffect, useRef, useState } from 'react'
import { api, errMsg } from '../lib/api'
import { AURAS } from '../lib/constants'
import { useToast } from '../context/ToastContext'
import MessageComposer from '../components/MessageComposer'
import MessageCard from '../components/MessageCard'
import { SkeletonCard } from '../components/Loading'
import { StatCard } from '../components/Charts'

export default function WallPage() {
  const toast = useToast()
  const [messages, setMessages] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [aura, setAura] = useState('all')
  const [sort, setSort] = useState('latest')
  const [loadingMore, setLoadingMore] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const feedTop = useRef(null)

  // debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim())
      setPage(1)
    }, 320)
    return () => clearTimeout(t)
  }, [search])

  const load = useCallback(
    async (p = 1) => {
      try {
        const { data } = await api.get('/api/messages', {
          params: { page: p, limit: 12, aura, sort, search: query },
        })
        setMessages((prev) => (p === 1 ? data.items : [...prev, ...data.items]))
        setPages(data.pages)
        setTotal(data.total)
        setPage(data.page)
      } catch (err) {
        toast.error(errMsg(err, 'Could not load the wall'))
      } finally {
        setLoading(false)
        setLoadingMore(false)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [aura, sort, query],
  )

  // initial + filter changes
  useEffect(() => {
    setLoading(true)
    load(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aura, sort, query, refreshKey])

  // stats + gentle live refresh
  useEffect(() => {
    let alive = true
    const fetchStats = () =>
      api
        .get('/api/stats')
        .then(({ data }) => alive && setStats(data))
        .catch(() => {})
    fetchStats()
    const id = setInterval(() => {
      fetchStats()
      // only silently refresh feed when viewing page 1, latest, no search
      if (page === 1 && sort === 'latest' && !query && window.scrollY < 500) load(1)
    }, 20000)
    return () => {
      alive = false
      clearInterval(id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, sort, query])

  const handlePosted = () => {
    setRefreshKey((k) => k + 1)
    feedTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const applyUpdate = (updated) => {
    setMessages((list) => list.map((m) => (m._id === updated._id ? { ...m, ...updated } : m)))
  }

  const removeLocal = (id) => {
    setMessages((list) => list.filter((m) => m._id !== id))
    setTotal((t) => Math.max(0, t - 1))
  }

  return (
    <div className="container" ref={feedTop}>
      <header className="page-head" style={{ textAlign: 'center' }}>
        <span className="badge-pill">🌌 Collective Gratitude Wall</span>
        <h1>Gratitude to the Universe</h1>
        <p>Pause, breathe, and release a warm thought into the cosmos.</p>
      </header>

      {stats && (
        <div className="stats-strip">
          <StatCard icon="📝" label="Thoughts shared" value={stats.totalMessages.toLocaleString()} accent="#fbbf24" />
          <StatCard icon="💖" label="Warmth sent" value={stats.totalLikes.toLocaleString()} accent="#f472b6" />
          <StatCard icon="💬" label="Replies" value={stats.totalComments.toLocaleString()} accent="#a78bfa" />
          <StatCard icon="🧑‍🚀" label="Souls" value={stats.totalUsers.toLocaleString()} accent="#34d399" />
        </div>
      )}

      <MessageComposer onPosted={handlePosted} />

      <div className="feed-toolbar">
        <div className="search-box">
          <span>🔎</span>
          <input
            className="input"
            placeholder="Search gratitudes…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button className="clear-search" onClick={() => setSearch('')} aria-label="Clear search">
              ✕
            </button>
          )}
        </div>
        <select className="select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
          <option value="latest">✨ Latest</option>
          <option value="top">💖 Most loved</option>
          <option value="oldest">⏳ Oldest</option>
        </select>
      </div>

      <div className="filter-chips" role="group" aria-label="Filter by feeling">
        <button className={`chip ${aura === 'all' ? 'active' : ''}`} onClick={() => setAura('all')}>
          All feelings
        </button>
        {AURAS.map((a) => (
          <button
            key={a.id}
            className={`chip ${aura === a.id ? 'active' : ''}`}
            onClick={() => setAura(a.id)}
            style={aura === a.id ? { background: a.glow, borderColor: a.color, boxShadow: `0 0 14px ${a.glow}` } : undefined}
          >
            {a.emoji} {a.label}
          </button>
        ))}
      </div>

      <div className="feed-meta muted">
        {loading ? 'Warming up the stars…' : `${total} ${total === 1 ? 'thought' : 'thoughts'} shining`}
      </div>

      <div className="message-feed">
        {loading ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : messages.length === 0 ? (
          <div className="empty-state">
            <span className="emoji">🌟</span>
            {query || aura !== 'all'
              ? 'No gratitudes match this filter — try another feeling.'
              : 'The sky is quiet right now. Be the first star to shine!'}
          </div>
        ) : (
          messages.map((m) => (
            <MessageCard key={m._id} msg={m} onChanged={(u) => (u === null ? removeLocal(m._id) : applyUpdate(u))} />
          ))
        )}
      </div>

      {!loading && page < pages && (
        <div className="load-more">
          <button className="btn" disabled={loadingMore} onClick={() => { setLoadingMore(true); load(page + 1) }}>
            {loadingMore ? 'Loading…' : `Load more (${page}/${pages})`}
          </button>
        </div>
      )}
    </div>
  )
}
