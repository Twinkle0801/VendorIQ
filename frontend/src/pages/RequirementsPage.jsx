import { useEffect, useState } from 'react'
import { EmptyState } from '../components/EmptyState'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { StatusPill } from '../components/StatusPill'
import { api } from '../services/api'
import { requiredValueText, shortFieldLabel } from '../utils/analyze'

const CATEGORY_LABELS = {
  pricing: 'PRICING',
  contract: 'CONTRACT',
  implementation: 'IMPLEMENTATION',
  support: 'SUPPORT',
  security: 'SECURITY',
}

function categoryLabel(field) {
  const prefix = field.includes('.') ? field.split('.')[0] : field
  return CATEGORY_LABELS[prefix] ?? prefix.toUpperCase()
}

/**
 * Read-only view of the procurement requirement set currently stored in
 * the database -- the same requirements POST /analyze scores every vendor
 * against. No add/edit/delete here; that's a later phase.
 */
export function RequirementsPage() {
  const [status, setStatus] = useState('loading') // 'loading' | 'ready' | 'error'
  const [requirements, setRequirements] = useState([])
  const [error, setError] = useState(null)

  useEffect(() => {
    api
      .listRequirements()
      .then((data) => {
        setRequirements(data)
        setStatus('ready')
      })
      .catch((err) => {
        setError(err.message)
        setStatus('error')
      })
  }, [])

  return (
    <div className="mx-auto max-w-6xl px-6 py-16 sm:py-24">
      <SectionHeading
        index="—"
        label="REQUIREMENTS"
        title="PROCUREMENT REQUIREMENTS"
        description="The requirement set every vendor proposal is scored against -- category, target value, weight, and whether it's mandatory. Read-only."
      />

      <div className="mt-12">
        {status === 'loading' && <p className="font-mono text-xs text-mist">LOADING…</p>}

        {status === 'error' && (
          <EmptyState title="REQUIREMENTS UNAVAILABLE" description={error ?? 'Could not reach the backend.'} />
        )}

        {status === 'ready' && requirements.length === 0 && (
          <EmptyState
            title="NO REQUIREMENTS DEFINED"
            description="No procurement requirements are currently stored. Analysis cannot run until a requirement set is defined."
          />
        )}

        {status === 'ready' && requirements.length > 0 && (
          <Reveal>
            <div className="overflow-x-auto border border-line">
              <table className="w-full min-w-[720px] border-collapse text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-line bg-surface text-[11px] tracking-widest text-mist">
                    <th className="px-4 py-3 font-normal">CATEGORY</th>
                    <th className="px-4 py-3 font-normal">REQUIREMENT</th>
                    <th className="px-4 py-3 font-normal">TARGET VALUE</th>
                    <th className="px-4 py-3 font-normal">WEIGHT</th>
                    <th className="px-4 py-3 font-normal">STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {requirements.map((req) => (
                    <tr key={req.id} className="border-b border-line last:border-b-0">
                      <td className="px-4 py-3 text-mist">{categoryLabel(req.field)}</td>
                      <td className="px-4 py-3 text-paper">
                        <span>{shortFieldLabel(req.field)}</span>
                        <span className="ml-2 text-mist">{req.field}</span>
                      </td>
                      <td className="px-4 py-3 text-paper">{requiredValueText(req)}</td>
                      <td className="px-4 py-3 text-mist">{req.weight} / 5</td>
                      <td className="px-4 py-3">
                        <StatusPill tone={req.mandatory ? 'danger' : 'mist'}>
                          {req.mandatory ? 'MANDATORY' : 'OPTIONAL'}
                        </StatusPill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
        )}
      </div>
    </div>
  )
}
