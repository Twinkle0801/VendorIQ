const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000'

async function handleResponse(res, path) {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.detail ?? `Request to ${path} failed with ${res.status}`)
  }
  return res.status === 204 ? null : res.json()
}

async function requestJson(path, options = {}) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  return handleResponse(res, path)
}

export const api = {
  health: () => requestJson('/health'),
  listVendors: () => requestJson('/vendors'),
  listRequirements: () => requestJson('/requirements'),
  saveRequirements: (requirements) =>
    requestJson('/requirements', {
      method: 'POST',
      body: JSON.stringify({ requirements }),
    }),
  getDashboard: () => requestJson('/dashboard'),
  uploadVendors: async (files) => {
    const formData = new FormData()
    for (const file of files) formData.append('files', file)
    // No Content-Type header here -- the browser sets the multipart
    // boundary itself, which requestJson's fixed JSON header would break.
    const res = await fetch(`${API_BASE_URL}/vendors/upload`, {
      method: 'POST',
      body: formData,
    })
    return handleResponse(res, '/vendors/upload')
  },
}
