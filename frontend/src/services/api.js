const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000'

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.detail ?? `Request to ${path} failed with ${res.status}`)
  }
  return res.status === 204 ? null : res.json()
}

export const api = {
  health: () => request('/health'),
  listVendors: () => request('/vendors'),
  listRequirements: () => request('/requirements'),
  saveRequirements: (requirements) =>
    request('/requirements', {
      method: 'POST',
      body: JSON.stringify({ requirements }),
    }),
  getDashboard: () => request('/dashboard'),
}
