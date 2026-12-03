// Közös API-segéd: a tokent a localStorage-ban tárolja, és minden kéréshez
// hozzáadja az "Authorization: Bearer <token>" fejlécet.

const API_URL = 'http://localhost:3000'
const TOKEN_KEY = 'stockaid_token'

export function getToken() {
  console.log('Getting token from localStorage')
  try { return localStorage.getItem(TOKEN_KEY) } catch { return null }
}

export function setToken(token) {
  console.log('Setting token:', token)
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch { /* localStorage nem elérhető */ }
}

// fetch() helyett ezt használd a backend hívásaihoz.
// 401 esetén a tokent töröljük, és "auth-expired" eseményt küldünk.
export async function apiFetch(path, options = {}) {
  console.log(`Fetching API endpoint: ${path}`)
  const headers = { ...(options.headers || {}) }
  if (options.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  const res = await fetch(API_URL + path, { ...options, headers })
  if (res.status === 401 && token) {
    setToken(null)
    window.dispatchEvent(new Event('auth-expired'))
  }
  return res
}

export async function login(username, password) {
  console.log('Attempting to login')
  const res = await fetch(API_URL + '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  console.log('Login response:', res)
  const data = await res.json().catch(() => ({}))
  if (res.ok) setToken(data.token)
  return { ok: res.ok, data }
}

export async function logout() {
  console.log('Logging out')
  try { await apiFetch('/api/logout', { method: 'POST' }) } catch { /* mindegy */ }
  setToken(null)
}

// Visszaadja a bejelentkezett felhasználót, vagy null-t, ha nincs érvényes token
export async function currentUser() {
  console.log('Fetching current user')
  if (!getToken()) return null
  try {
    const res = await apiFetch('/api/me')
    console.log('Current user response:', res)
    if (!res.ok) return null
    const data = await res.json()
    return { ...data.user, expiresAt: data.expiresAt }
  } catch {
    return null
  }
}
