import { useEffect, useState } from 'react'
import { api } from '../services/api'

/** Confirms the frontend can actually reach the FastAPI backend, and
 * surfaces whether AI features are configured. */
export function BackendStatus() {
  const [status, setStatus] = useState('checking')
  const [aiConfigured, setAiConfigured] = useState(false)

  useEffect(() => {
    api
      .health()
      .then((data) => {
        setStatus('connected')
        setAiConfigured(Boolean(data.ai_configured))
      })
      .catch(() => setStatus('unreachable'))
  }, [])

  const dotClass =
    status === 'connected' ? 'bg-emerald-500' : status === 'checking' ? 'bg-amber-400' : 'bg-red-500'

  return (
    <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600">
      <span className={`h-2 w-2 rounded-full ${dotClass}`} />
      <span>
        Backend: <span className="font-medium">{status}</span>
      </span>
      {status === 'connected' && !aiConfigured && (
        <span className="ml-2 rounded bg-amber-100 px-2 py-0.5 font-medium text-amber-800">
          ANTHROPIC_API_KEY not set
        </span>
      )}
    </div>
  )
}
