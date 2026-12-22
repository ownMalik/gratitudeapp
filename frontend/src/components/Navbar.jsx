import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'

export default function Navbar() {
  const { user, logout } = useAuth()
  const { theme, toggle } = useTheme()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  // close the user dropdown on any outside click
  useEffect(() => {
    if (!menuOpen) return
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [menuOpen])

  const handleLogout = () => {
    setMenuOpen(false)
    logout()
    navigate('/')
  }

  return (
    <header className="navbar">
      <div className="container wide nav-inner">
        <Link to="/" className="brand" onClick={() => setMenuOpen(false)}>
          <span className="brand-mark">✨</span>
          <span className="brand-name">Gratitude</span>
          <span className="brand-sub">Universe</span>
        </Link>

        <nav className={`nav-links ${menuOpen ? 'open' : ''}`}>
          <NavLink to="/" end onClick={() => setMenuOpen(false)}>
            🧱 Wall
          </NavLink>
          <NavLink to="/insights" onClick={() => setMenuOpen(false)}>
            📊 Insights
          </NavLink>
          <NavLink to="/journal" onClick={() => setMenuOpen(false)}>
            📔 Journal
          </NavLink>
        </nav>

        <div className="nav-actions">
          <button
            className="btn btn-icon btn-ghost"
            onClick={toggle}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>

          {user ? (
            <div className="user-menu" ref={menuRef}>
              <button className="user-pill" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen}>
                <span className="avatar-mini">{user.avatar || '✨'}</span>
                <span className="user-pill-name">{user.username}</span>
              </button>
              {menuOpen && (
                <div className="dropdown card" onClick={() => setMenuOpen(false)}>
                  <Link to={`/u/${user.username}`} className="dropdown-item">
                    👤 My profile
                  </Link>
                  <Link to="/journal" className="dropdown-item">
                    📔 My journal
                  </Link>
                  <button className="dropdown-item danger" onClick={handleLogout}>
                    🚪 Log out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="nav-auth">
              <Link to="/login" className="btn btn-sm">
                Log in
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Sign up
              </Link>
            </div>
          )}

          <button
            className="btn btn-icon btn-ghost nav-burger"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Menu"
          >
            ☰
          </button>
        </div>
      </div>
    </header>
  )
}
