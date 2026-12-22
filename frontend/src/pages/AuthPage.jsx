import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

export function LoginPage() {
  const { login } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from || '/'

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    const res = await login(identifier.trim(), password)
    setBusy(false)
    if (res.ok) {
      toast.success('Welcome back ✨')
      navigate(from, { replace: true })
    } else {
      setError(res.error)
    }
  }

  return (
    <div className="auth-wrap container fade-up">
      <form className="card auth-card" onSubmit={submit}>
        <div className="auth-head">
          <span className="auth-emoji">🪐</span>
          <h1>Welcome back</h1>
          <p className="muted">Log in to your gratitude practice</p>
        </div>

        {error && <div className="form-error">{error}</div>}

        <label className="field">
          <span>Email or username</span>
          <input
            className="input"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="you@example.com"
            autoComplete="username"
            required
          />
        </label>

        <label className="field">
          <span>Password</span>
          <input
            className="input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            autoComplete="current-password"
            required
          />
        </label>

        <button className="btn btn-primary wide-btn" disabled={busy}>
          {busy ? 'Logging in…' : 'Log in 🚀'}
        </button>

        <p className="auth-alt muted">
          New here? <Link to="/register">Create an account</Link>
        </p>
        <p className="auth-demo muted">
          Demo account: <code>demo@gratitude.app</code> · <code>gratitude123</code>
        </p>
      </form>
    </div>
  )
}

export function RegisterPage() {
  const { register } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (password.length < 6) {
      setError('Password must be at least 6 characters')
      return
    }
    setBusy(true)
    const res = await register(username.trim(), email.trim(), password)
    setBusy(false)
    if (res.ok) {
      toast.success('Account created — welcome to the universe 🌌')
      navigate('/', { replace: true })
    } else {
      setError(res.error)
    }
  }

  return (
    <div className="auth-wrap container fade-up">
      <form className="card auth-card" onSubmit={submit}>
        <div className="auth-head">
          <span className="auth-emoji">🌠</span>
          <h1>Create your account</h1>
          <p className="muted">Own your posts, build a streak, keep a private journal</p>
        </div>

        {error && <div className="form-error">{error}</div>}

        <label className="field">
          <span>Username</span>
          <input
            className="input"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="star_gazer"
            minLength={3}
            maxLength={24}
            pattern="[a-zA-Z0-9_]+"
            title="Letters, numbers and underscores only"
            required
          />
        </label>

        <label className="field">
          <span>Email</span>
          <input
            className="input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />
        </label>

        <label className="field">
          <span>Password</span>
          <input
            className="input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            minLength={6}
            autoComplete="new-password"
            required
          />
        </label>

        <button className="btn btn-primary wide-btn" disabled={busy}>
          {busy ? 'Creating…' : 'Sign up ✨'}
        </button>

        <p className="auth-alt muted">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </div>
  )
}
