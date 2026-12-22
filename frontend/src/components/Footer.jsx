import { useEffect, useState } from 'react'

export default function Footer() {
  const [health, setHealth] = useState(null)

  useEffect(() => {
    let alive = true
    const check = () =>
      fetch('/health')
        .then((r) => r.json())
        .then((d) => alive && setHealth(d))
        .catch(() => alive && setHealth(null))
    check()
    const id = setInterval(check, 30000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [])

  const ok = health?.server === 'ok'

  return (
    <footer className="footer">
      <div className="container wide footer-inner">
        <span>
          ✨ Gratitude Universe — notice the good things, share them freely.
        </span>
        <span className={`health ${ok ? 'up' : 'down'}`}>
          <span className="pulse-dot" /> API {ok ? 'online' : 'offline'}
          {health?.backend ? ` · ${health.backend} store` : ''}
        </span>
      </div>
    </footer>
  )
}
