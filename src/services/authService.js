const AUTH_STORAGE_KEY = 'healthos-supabase-session'

export function getSupabaseConfig() {
  const url = String(import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '')
  const anonKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim()
  return url && anonKey ? { url, anonKey } : null
}
export function isSupabaseConfigured() { return Boolean(getSupabaseConfig()) }

function persistSession(session) {
  if (session) localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session))
  else localStorage.removeItem(AUTH_STORAGE_KEY)
}
export function getStoredAuthSession() {
  try { return JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || 'null') }
  catch { return null }
}
export function clearStoredAuthSession() { persistSession(null) }

async function authRequest(path, body, method = 'POST', token = '') {
  const config = getSupabaseConfig()
  if (!config) throw new Error('Real account sign-in is not configured yet. Add the Supabase URL and anon key to your .env file, or use the local demo.')
  const response = await fetch(`${config.url}/auth/v1/${path}`, {
    method,
    headers: {
      apikey: config.anonKey,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.msg || result.message || result.error_description || 'Authentication failed. Please check your details and try again.')
  return result
}

function toSession(result, provider = 'Email and password') {
  const user = result.user || (result.id ? result : null)
  if (!user?.id || !result.access_token) return null
  return {
    name: user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'HealthOS user',
    email: user.email || '', provider, demo: false, user,
    access_token: result.access_token,
    refresh_token: result.refresh_token,
    token_type: result.token_type || 'bearer',
    expires_at: Date.now() + Number(result.expires_in || 3600) * 1000,
  }
}


export async function signInWithEmail({ email, password }) {
  const result = await authRequest('token?grant_type=password', {
    email: email.trim().toLowerCase(),
    password,
  })

  const session = toSession(result, 'Email and password')

  if (!session) {
    throw new Error('The authentication service did not return a valid session.')
  }

  persistSession(session)
  return session
}


export async function signUpWithEmail({ name, email, password }) {
  const redirectTo = new URL(
    import.meta.env.BASE_URL,
    window.location.origin
  ).toString()

  const result = await authRequest(
    `signup?redirect_to=${encodeURIComponent(redirectTo)}`,
    {
      email: email.trim().toLowerCase(),
      password,
      data: { full_name: name.trim() },
    }
  )

  const session = toSession(result)

  if (session) persistSession(session)

  return {
    session,
    needsEmailConfirmation: !session,
    user: result.user || (result.id ? result : null),
  }
}




export async function refreshAuthSession(session) {
  if (!session?.refresh_token || session.demo) throw new Error('This session cannot be refreshed.')
  const result = await authRequest('token?grant_type=refresh_token', { refresh_token: session.refresh_token })
  const refreshed = toSession(result, session.provider || 'Email and password')
  if (!refreshed) throw new Error('The authentication service did not return a refreshed session.')
  persistSession(refreshed)
  return refreshed
}


export function startOAuth(provider) {
  const config = getSupabaseConfig()
  if (!config) throw new Error('Configure Supabase before using external sign-in.')

  const redirectTo = new URL(import.meta.env.BASE_URL, window.location.origin).toString()
  const url = `${config.url}/auth/v1/authorize?provider=${encodeURIComponent(provider)}&redirect_to=${encodeURIComponent(redirectTo)}`
  window.location.assign(url)
}


export async function consumeOAuthCallback() {
  const hash = window.location.hash
  if (!hash || !hash.includes('access_token=')) return null
  const params = new URLSearchParams(hash.slice(1))
  const accessToken = params.get('access_token')
  if (!accessToken) return null
  const config = getSupabaseConfig()
  if (!config) return null
  const userResponse = await fetch(`${config.url}/auth/v1/user`, {
    headers: { apikey: config.anonKey, Authorization: `Bearer ${accessToken}` },
  })
  const user = await userResponse.json().catch(() => ({}))
  if (!userResponse.ok || !user.id) throw new Error('Could not verify the returned sign-in session.')
  const session = {
    name: user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'HealthOS user',
    email: user.email || '', provider: 'OAuth', demo: false, user,
    access_token: accessToken, refresh_token: params.get('refresh_token') || '',
    token_type: params.get('token_type') || 'bearer',
    expires_at: Date.now() + Number(params.get('expires_in') || 3600) * 1000,
  }
  persistSession(session)
  window.history.replaceState({}, document.title, window.location.pathname + window.location.search)
  return session
}

export async function signOut(session) {
  if (session?.access_token && !session.demo && getSupabaseConfig()) {
    try { await authRequest('logout', null, 'POST', session.access_token) } catch (error) { console.warn('Remote logout could not be confirmed:', error) }
  }
  persistSession(null)
  localStorage.removeItem('healthos-demo-session')
}
