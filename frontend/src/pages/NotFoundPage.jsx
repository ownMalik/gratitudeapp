import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <div className="container fade-up">
      <div className="empty-state" style={{ marginTop: '4rem' }}>
        <span className="emoji">🧭</span>
        <h2 style={{ marginBottom: 8 }}>This corner of the cosmos doesn’t exist</h2>
        <p className="muted" style={{ marginBottom: 18 }}>
          The page you were looking for drifted away.
        </p>
        <Link to="/" className="btn btn-primary">
          → Back to the wall
        </Link>
      </div>
    </div>
  )
}
