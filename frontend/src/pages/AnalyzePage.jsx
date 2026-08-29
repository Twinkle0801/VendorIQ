import { useEffect, useState } from 'react'
import { EmptyState } from '../components/EmptyState'
import { MissingInformation } from '../components/MissingInformation'
import { Reveal } from '../components/Reveal'
import { RequirementsComparison } from '../components/RequirementsComparison'
import { RiskPanel } from '../components/RiskPanel'
import { ScoreBreakdownPanel } from '../components/ScoreBreakdownPanel'
import { SectionHeading } from '../components/SectionHeading'
import { useDashboard } from '../hooks/useDashboard'
import { api } from '../services/api'

function RunAnalysisButton({ onRun, running }) {
  return (
    <button
      type="button"
      onClick={onRun}
      disabled={running}
      className="border border-accent bg-accent px-5 py-2.5 font-mono text-xs tracking-widest text-accent-ink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {running ? 'RUNNING…' : 'RUN ANALYSIS'}
    </button>
  )
}

export function AnalyzePage() {
  const { status, data, error, refetch } = useDashboard()
  const [running, setRunning] = useState(false)
  const [runError, setRunError] = useState(null)
  const [requirements, setRequirements] = useState([])
  const [selectedVendorId, setSelectedVendorId] = useState(null)

  useEffect(() => {
    api.listRequirements().then(setRequirements).catch(() => {})
  }, [])

  useEffect(() => {
    if (data && !selectedVendorId) {
      setSelectedVendorId(data.ranking[0] ?? data.vendors[0]?.vendor_id ?? null)
    }
  }, [data, selectedVendorId])

  async function handleRunAnalysis() {
    setRunning(true)
    setRunError(null)
    try {
      await api.runAnalysis()
      await refetch()
    } catch (err) {
      setRunError(err.message)
    } finally {
      setRunning(false)
    }
  }

  const selectedVendor = data?.vendors.find((v) => v.vendor_id === selectedVendorId)

  return (
    <div className="mx-auto max-w-4xl px-6 py-16 sm:py-24">
      <SectionHeading
        index="02"
        label="ANALYZE"
        title="WHAT DO THE PROPOSALS ACTUALLY SAY?"
        description="Score breakdowns, requirement matches, risks, and missing information -- computed deterministically from the extracted vendor data."
      />

      <div className="mt-12">
        {status === 'loading' && <p className="font-mono text-xs text-mist">LOADING…</p>}

        {status === 'error' && (
          <EmptyState
            title="ANALYSIS UNAVAILABLE"
            description={error ?? 'Could not reach the backend.'}
          />
        )}

        {status === 'empty' && (
          <EmptyState
            title={runError ? 'ANALYSIS UNAVAILABLE' : 'NO ANALYSIS YET'}
            description={
              runError ??
              'Upload vendor proposals, then run analysis to generate score breakdowns, requirement matches, and risk detection.'
            }
            action={<RunAnalysisButton onRun={handleRunAnalysis} running={running} />}
          />
        )}

        {status === 'ready' && data && (
          <div className="space-y-16">
            <Reveal>
              <p className="font-mono text-xs tracking-widest text-mist">SCORE BREAKDOWN</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {data.vendors.map((vendor) => (
                  <button
                    key={vendor.vendor_id}
                    type="button"
                    onClick={() => setSelectedVendorId(vendor.vendor_id)}
                    className={`border px-3 py-1.5 font-mono text-xs tracking-widest transition-colors ${
                      vendor.vendor_id === selectedVendorId
                        ? 'border-accent text-accent'
                        : 'border-line text-mist hover:text-paper'
                    }`}
                  >
                    {vendor.vendor_name}
                  </button>
                ))}
              </div>
              <div className="mt-6">
                <ScoreBreakdownPanel vendorAnalysis={selectedVendor} />
              </div>
            </Reveal>

            <Reveal>
              <p className="font-mono text-xs tracking-widest text-mist">REQUIREMENTS</p>
              <div className="mt-4">
                <RequirementsComparison requirements={requirements} vendors={data.vendors} />
              </div>
            </Reveal>

            <Reveal>
              <p className="font-mono text-xs tracking-widest text-mist">RISKS</p>
              <div className="mt-4">
                <RiskPanel vendors={data.vendors} />
              </div>
            </Reveal>

            <Reveal>
              <p className="font-mono text-xs tracking-widest text-mist">MISSING INFORMATION</p>
              <div className="mt-4">
                <MissingInformation vendors={data.vendors} />
              </div>
            </Reveal>
          </div>
        )}
      </div>
    </div>
  )
}
