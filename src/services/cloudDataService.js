import { getSupabaseConfig } from './authService'

async function request(path, session, options = {}) {
  const config = getSupabaseConfig()
  if (!config || !session?.access_token) throw new Error('A configured, authenticated account is required for cloud sync.')
  const response = await fetch(`${config.url}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: config.anonKey,
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  })
  if (!response.ok) {
    const message = await response.text().catch(() => '')
    throw new Error(message || `Cloud sync failed (${response.status}).`)
  }
  if (response.status === 204) return null
  return response.json().catch(() => null)
}

export async function loadCloudData(session) {
  const rows = await request(`healthos_user_data?select=payload&user_id=eq.${encodeURIComponent(session.user.id)}&limit=1`, session, { method: 'GET' })
  return Array.isArray(rows) && rows[0]?.payload ? rows[0].payload : null
}

export async function saveCloudData(session, data) {
  return request('healthos_user_data?on_conflict=user_id', session, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ user_id: session.user.id, payload: data, updated_at: new Date().toISOString() }),
  })
}
