import { useEffect, useState } from 'react'
import { api } from '../services/api'

const DOT_TONE = {
  checking: 'bg-mist',
  online: 'bg-accent',
  offline: 'bg-danger',
}

const LABEL = {
  checking: 'CHECKING…',
  online: 'BACKEND ONLINE',
  offline: 'BACKEND OFFLINE',
}

/** Small, unobtrusive dev/status indicator -- confirms live backend
 * connectivity without dominating the product presentation. */
export function DevStatus() {
  const [status, setStatus] = useState('checking')
  const [aiConfigured, setAiConfigured] = useState(false)

  useEffect(() => {
    let cancelled = false
    api
      .health()
      .then((data) => {
        if (cancelled) return
        setStatus('online')
        setAiConfigured(Boolean(data.ai_configured))
      })
      .catch(() => {
        if (!cancelled) setStatus('offline')
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div
      className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full border border-line bg-surface/90 px-3 py-1.5 font-mono text-[10px] tracking-widest text-mist backdrop-blur"
      role="status"
      aria-live="polite"
    >
      <span className={`h-1.5 w-1.5 rounded-full ${DOT_TONE[status]}`} aria-hidden="true" />
      <span>{LABEL[status]}</span>
      {status === 'online' && !aiConfigured && (
        <span className="text-danger">· NO API KEY</span>
      )}
    </div>
  )
}
