import { useCallback, useEffect, useState } from 'react'
import { api } from '../services/api'

/**
 * Fetches GET /dashboard and classifies the real backend state:
 *  - 'loading'  while the request is in flight
 *  - 'empty'    request succeeded but no analysis exists yet (null body)
 *  - 'ready'    a real DashboardResult was returned
 *  - 'error'    the request itself failed (network/5xx)
 * Never fabricates data for any of these states.
 */
export function useDashboard() {
  const [status, setStatus] = useState('loading')
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  const refetch = useCallback(() => {
    setStatus((current) => (current === 'ready' ? current : 'loading'))
    return api
      .getDashboard()
      .then((result) => {
        setData(result)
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
  }, [refetch])

  return { status, data, error, refetch }
}
