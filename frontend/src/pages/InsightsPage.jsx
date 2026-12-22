import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, errMsg } from '../lib/api'
import { auraOf, timeAgo } from '../lib/constants'
import { useToast } from '../context/ToastContext'
import { BarChart, DonutChart, StatCard } from '../components/Charts'
import { Spinner } from '../components/Loading'

export default function InsightsPage() {
  const toast = useToast()
  const [stats, setStats] = useState(null)

  useEffect(() => {
    api
      .get('/api/stats')
      .then(({ data }) => setStats(data))
      .catch((err) => toast.error(errMsg(err, 'Could not load insights')))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!stats) return <Spinner label="Reading the cosmos…" />

  const peak = stats.trend.reduce((best, d) => (d.count > best.count ? d : best), stats.trend[0] || { count: 0 })

  return (
    <div className="container wide fade-up">
      <header className="page-head">
        <h1>📊 Universe Insights</h1>
        <p>How gratitude has been flowing across the wall — live numbers, no fluff.</p>
      </header>

      <div className="stats-strip">
        <StatCard icon="📝" label="Total messages" value={stats.totalMessages.toLocaleString()} accent="#fbbf24" />
        <StatCard icon="💖" label="Reactions sent" value={stats.totalLikes.toLocaleString()} accent="#f472b6" />
        <StatCard icon="💬" label="Conversations" value={stats.totalComments.toLocaleString()} accent="#a78bfa" />
        <StatCard icon="🧑‍🚀" label="Registered souls" value={stats.totalUsers.toLocaleString()} accent="#34d399" />
      </div>

      <div className="insight-grid">
        <section className="card panel">
          <h2>Feelings on the wall</h2>
          <p className="muted panel-sub">Distribution of posted auras</p>
          <DonutChart data={stats.byAura} />
        </section>

        <section className="card panel">
          <h2>Last 7 days</h2>
          <p className="muted panel-sub">
            {peak?.count ? `Peak: ${peak.count} on ${peak.date}` : 'Messages per day'}
          </p>
          <BarChart data={stats.trend} />
        </section>
      </div>

      <section className="card panel">
        <h2>💖 Most loved messages</h2>
        <p className="muted panel-sub">The thoughts that resonated the most</p>
        {stats.top.length === 0 ? (
          <div className="empty-state">
            <span className="emoji">🌌</span>
            Nothing here yet — reactions will appear as the wall fills up.
          </div>
        ) : (
          <ol className="top-list">
            {stats.top.map((m, i) => {
              const a = auraOf(m.aura)
              return (
                <li key={m._id} className="top-item">
                  <span className="top-rank" style={{ background: a.glow, color: a.color }}>
                    {i + 1}
                  </span>
                  <div className="top-body">
                    <p>“{m.text}”</p>
                    <span className="muted">
                      — {m.name} · {timeAgo(m.createdAt)}
                    </span>
                  </div>
                  <span className="top-likes">💖 {m.likeCount || 0}</span>
                </li>
              )
            })}
          </ol>
        )}
        <div className="panel-foot">
          <Link to="/" className="btn btn-sm">
            → Head to the wall
          </Link>
        </div>
      </section>
    </div>
  )
}
