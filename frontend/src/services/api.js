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
  runAnalysis: () => requestJson('/analyze', { method: 'POST' }),
  getAnalysisHistory: () => requestJson('/analysis/history'),
  getAnalysisHistoryDetail: (id) => requestJson(`/analysis/history/${id}`),
  deleteVendor: (vendorId) => requestJson(`/vendors/${vendorId}`, { method: 'DELETE' }),
  askQuestion: (question) =>
    requestJson('/ask', {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),

  /**
   * Uploads vendor proposal PDFs and reports real byte-level progress via
   * XMLHttpRequest (fetch() has no upload-progress event). onProgress
   * receives an integer 0-100.
   */
  uploadVendors: (files, onProgress) =>
    new Promise((resolve, reject) => {
      const formData = new FormData()
      for (const file of files) formData.append('files', file)

      const xhr = new XMLHttpRequest()
      xhr.open('POST', `${API_BASE_URL}/vendors/upload`)

      if (onProgress) {
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            onProgress(Math.round((event.loaded / event.total) * 100))
          }
        }
      }

      xhr.onload = () => {
        let body = {}
        try {
          body = JSON.parse(xhr.responseText)
        } catch {
          // non-JSON error body, fall through with an empty object
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(body)
        } else {
          reject(new Error(body.detail ?? `Upload failed with ${xhr.status}`))
        }
      }
      xhr.onerror = () => reject(new Error('Network error while uploading.'))
      xhr.send(formData)
    }),
}
