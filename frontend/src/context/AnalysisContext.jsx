import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { api } from '../services/api'

const AnalysisContext = createContext(null)

/**
 * Single source of truth for "does an analysis exist, and is one running
 * right now" -- shared by the Ingest page's ANALYZE button and the Analyze
 * page. Both used to track this independently (separate useState, separate
 * GET /dashboard calls), so starting a run from Ingest and navigating to
 * Analyze before it finished left the Analyze page's own fresh fetch
 * permanently stuck on "no analysis yet", with no way to learn the run
 * later completed -- and nothing stopped a second POST /analyze firing
 * from the Analyze page in the meantime.
 *
 * status is exactly one of:
 *   'loading' -- the initial GET /dashboard hasn't resolved yet
 *   'empty'   -- no analysis exists
 *   'running' -- POST /analyze is in flight (never true at the same time as 'empty')
 *   'ready'   -- `data` holds a real DashboardResult
 *   'error'   -- the last request failed; `error` holds the backend's message
 */
export function AnalysisProvider({ children }) {
  const [status, setStatus] = useState('loading')
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const statusRef = useRef(status)
  statusRef.current = status

  const refetch = useCallback(() => {
    setStatus((current) => (current === 'running' ? current : 'loading'))
    return api
      .getDashboard()
      .then((result) => {
        setData(result)
        setError(null)
        setStatus(result ? 'ready' : 'empty')
        return result
      })
      .catch((err) => {
        setError(err.message)
        setStatus('error')
      })
  }, [])

  useEffect(() => {
    refetch()
    // Runs once for the app's lifetime, not per page mount -- every
    // in-app mutation that can change this (running an analysis, deleting
    // a vendor) explicitly calls refetch()/updates state itself instead of
    // relying on a remount to notice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const runAnalysis = useCallback(async () => {
    // Guards against a second POST /analyze firing while one is already in
    // flight, regardless of which page (or button) triggers it. The ref is
    // set synchronously here (not just via setStatus) because several
    // synchronous calls in the same tick -- e.g. a stuck key or a fast
    // multi-click firing native click events before React re-renders --
    // would otherwise all read the same stale statusRef.current and all
    // pass the guard, each kicking off its own real POST /analyze.
    if (statusRef.current === 'running') return
    statusRef.current = 'running'
    setStatus('running')
    setError(null)
    try {
      // POST /analyze already returns the complete DashboardResult, so it
      // is used directly -- no second GET /dashboard round trip, and no
      // window where the freshly-committed result might not yet be visible
      // to a separate request.
      const result = await api.runAnalysis()
      setData(result)
      setStatus('ready')
    } catch (err) {
      setError(err.message)
      setStatus('error')
    }
  }, [])

  return (
    <AnalysisContext.Provider value={{ status, data, error, refetch, runAnalysis }}>
      {children}
    </AnalysisContext.Provider>
  )
}

export function useAnalysis() {
  const ctx = useContext(AnalysisContext)
  if (!ctx) {
    throw new Error('useAnalysis must be used within an AnalysisProvider')
  }
  return ctx
}
