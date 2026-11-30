// Közös API-segéd: a tokent a localStorage-ban tárolja, és minden kéréshez
// hozzáadja az "Authorization: Bearer <token>" fejlécet.

const API_URL = 'http://localhost:3000'
const TOKEN_KEY = 'stockaid_token'

export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY) } catch { return null }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch { /* localStorage nem elérhető */ }
}

// fetch() helyett ezt használd a backend hívásaihoz.
// 401 esetén a tokent töröljük, és "auth-expired" eseményt küldünk.
export async function apiFetch(path, options = {}) {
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
  const res = await fetch(API_URL + '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  const data = await res.json().catch(() => ({}))
  if (res.ok) setToken(data.token)
  return { ok: res.ok, data }
}

export async function logout() {
  try { await apiFetch('/api/logout', { method: 'POST' }) } catch { /* mindegy */ }
  setToken(null)
}

// Visszaadja a bejelentkezett felhasználót, vagy null-t, ha nincs érvényes token
export async function currentUser() {
  if (!getToken()) return null
  try {
    const res = await apiFetch('/api/me')
    if (!res.ok) return null
    const data = await res.json()
    return { ...data.user, expiresAt: data.expiresAt }
  } catch {
    return null
  }
}
