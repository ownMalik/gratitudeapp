import axios from 'axios'

/** Relative base URL — Vite proxies /api to the backend in dev/preview. */
export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '' })

export const TOKEN_KEY = 'gratitude_token'
export const GUEST_KEY = 'gratitude_guest_id'

export const getToken = () => localStorage.getItem(TOKEN_KEY) || ''
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY)

/** Stable anonymous identity so guests can post/own/like without an account. */
export function getGuestId() {
  let id = localStorage.getItem(GUEST_KEY)
  if (!id) {
    id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `g-${Date.now()}-${Math.random().toString(36).slice(2)}`
    localStorage.setItem(GUEST_KEY, id)
  }
  return id
}

api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  config.headers['X-Guest-Id'] = getGuestId()
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) clearToken()
    return Promise.reject(err)
  },
)

export function errMsg(err, fallback = 'Something went wrong') {
  return err?.response?.data?.error || err?.message || fallback
}
