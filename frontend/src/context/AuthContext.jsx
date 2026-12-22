import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, clearToken, getToken, setToken, errMsg } from '../lib/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(!!getToken())

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setUser(null)
      setStats(null)
      setLoading(false)
      return
    }
    try {
      const { data } = await api.get('/api/auth/me')
      setUser(data.user)
      setStats(data.stats)
    } catch {
      clearToken()
      setUser(null)
      setStats(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const login = useCallback(async (identifier, password) => {
    try {
      const { data } = await api.post('/api/auth/login', { identifier, password })
      setToken(data.token)
      setUser(data.user)
      await refresh()
      return { ok: true }
    } catch (err) {
      return { ok: false, error: errMsg(err, 'Login failed') }
    }
  }, [refresh])

  const register = useCallback(async (username, email, password) => {
    try {
      const { data } = await api.post('/api/auth/register', { username, email, password })
      setToken(data.token)
      setUser(data.user)
      await refresh()
      return { ok: true }
    } catch (err) {
      return { ok: false, error: errMsg(err, 'Registration failed') }
    }
  }, [refresh])

  const logout = useCallback(() => {
    clearToken()
    setUser(null)
    setStats(null)
  }, [])

  const updateProfile = useCallback(async (patch) => {
    try {
      const { data } = await api.put('/api/auth/me', patch)
      setUser(data.user)
      return { ok: true }
    } catch (err) {
      return { ok: false, error: errMsg(err, 'Could not update profile') }
    }
  }, [])

  const value = useMemo(
    () => ({ user, stats, loading, login, register, logout, refresh, updateProfile }),
    [user, stats, loading, login, register, logout, refresh, updateProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
