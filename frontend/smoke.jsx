/* Render-smoke test: server-renders every route to catch runtime errors. */
if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map()
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  }
}
if (typeof globalThis.window === 'undefined') globalThis.window = globalThis
if (typeof globalThis.document === 'undefined') {
  globalThis.document = {
    addEventListener() {},
    removeEventListener() {},
    body: { style: {} },
    querySelector: () => null,
    documentElement: { setAttribute() {}, getAttribute: () => null },
    createElement: () => ({ style: {}, click() {}, setAttribute() {} }),
  }
}

import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from './src/context/ThemeContext.jsx'
import { ToastProvider } from './src/context/ToastContext.jsx'
import { AuthProvider } from './src/context/AuthContext.jsx'
import App from './src/App.jsx'

const routes = ['/', '/insights', '/journal', '/login', '/register', '/u/stardust', '/definitely-not-a-page']

let failed = 0
for (const route of routes) {
  try {
    const html = renderToString(
      <MemoryRouter initialEntries={[route]}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <App />
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </MemoryRouter>,
    )
    if (!html || html.length < 100) throw new Error(`suspiciously small render (${html.length} chars)`)
    console.log(`✅ ${route} → ${html.length} chars`)
  } catch (err) {
    failed++
    console.error(`❌ ${route} → ${err.message}`)
    console.error(err.stack?.split('\n').slice(0, 5).join('\n'))
  }
}
console.log(failed ? `\n${failed} route(s) FAILED` : '\nAll routes rendered successfully')
process.exit(failed ? 1 : 0)
