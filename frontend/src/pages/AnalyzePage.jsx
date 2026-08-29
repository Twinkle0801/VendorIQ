import { useEffect, useState } from 'react'
import { EmptyState } from '../components/EmptyState'
import { Icon } from '../components/Icon'
import { Reveal } from '../components/Reveal'
import { ScoreBreakdownPanel } from '../components/ScoreBreakdownPanel'
import { SectionHeading } from '../components/SectionHeading'
import { ComplianceDonut } from '../components/analyze/ComplianceDonut'
import { ComplianceHeatmap } from '../components/analyze/ComplianceHeatmap'
import { KpiCards } from '../components/analyze/KpiCards'
import { MissingInfoSummary } from '../components/analyze/MissingInfoSummary'
import { RankingChart } from '../components/analyze/RankingChart'
import { RecommendationCard } from '../components/analyze/RecommendationCard'
import { RiskCards } from '../components/analyze/RiskCards'
import { VendorDetailDrawer } from '../components/analyze/VendorDetailDrawer'
import { useAnalysis } from '../context/AnalysisContext'
import { api } from '../services/api'
import { tallyComplianceCounts } from '../utils/analyze'

function RunAnalysisButton({ onRun, label = 'RUN ANALYSIS' }) {
  return (
    <button
      type="button"
      onClick={onRun}
      className="border border-accent bg-accent px-5 py-2.5 font-mono text-xs tracking-widest text-accent-ink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {label}
    </button>
  )
}

function SectionLabel({ children }) {
  return <p className="font-mono text-[11px] tracking-widest text-mist">{children}</p>
}

export function AnalyzePage() {
  const { status, data, error, runAnalysis } = useAnalysis()
  const [requirements, setRequirements] = useState([])
  const [selectedVendorId, setSelectedVendorId] = useState(null)
  const [detailOpen, setDetailOpen] = useState(false)

  useEffect(() => {
    api.listRequirements().then(setRequirements).catch(() => {})
  }, [])

  useEffect(() => {
    if (data && !selectedVendorId) {
      setSelectedVendorId(data.ranking[0] ?? data.vendors[0]?.vendor_id ?? null)
    }
  }, [data, selectedVendorId])

  const selectedVendor = data?.vendors.find((v) => v.vendor_id === selectedVendorId)
  const recommendedVendor = data?.vendors.find(
    (v) => v.vendor_id === data.decision_summary.recommended_vendor_id,
  )
  const qualifiedCount = data ? data.vendors.filter((v) => !v.disqualified).length : 0
  const disqualifiedCount = data ? data.vendors.length - qualifiedCount : 0
  const complianceCounts = data ? tallyComplianceCounts(data.vendors) : null

  return (
    <div className="mx-auto max-w-6xl px-6 py-16 sm:py-24">
      <SectionHeading
        index="02"
        label="ANALYZE"
        title="VENDOR ANALYSIS"
        description={
          data
            ? `${data.vendors.length} proposal${data.vendors.length === 1 ? '' : 's'} analyzed against ${requirements.length} procurement requirement${requirements.length === 1 ? '' : 's'}.`
            : 'Score breakdowns, requirement matches, risks, and missing information -- computed deterministically from the extracted vendor data.'
        }
      />

      <div className="mt-12">
        {status === 'loading' && <p className="font-mono text-xs text-mist">LOADING…</p>}

        {status === 'error' && (
          <EmptyState
            title="ANALYSIS UNAVAILABLE"
            description={error ?? 'Could not reach the backend.'}
            action={<RunAnalysisButton onRun={runAnalysis} label="RETRY ANALYSIS" />}
          />
        )}

        {status === 'empty' && (
          <EmptyState
            title="NO ANALYSIS YET"
            description="Upload vendor proposals, then run analysis to generate score breakdowns, requirement matches, and risk detection."
            action={<RunAnalysisButton onRun={runAnalysis} />}
          />
        )}

        {status === 'running' && (
          <EmptyState
            title="ANALYZING…"
            description="Running score breakdowns, requirement matching, and risk detection. This can take a minute for multiple vendors."
          />
        )}

        {status === 'ready' && data && (
          <div className="space-y-10">
            <RecommendationCard decisionSummary={data.decision_summary} vendor={recommendedVendor} />

            <KpiCards
              vendorCount={data.vendors.length}
              qualifiedCount={qualifiedCount}
              disqualifiedCount={disqualifiedCount}
              requirementCount={requirements.length}
            />

            <Reveal>
              <SectionLabel>VENDOR COMPARISON</SectionLabel>
              <div className="mt-3">
                <RankingChart
                  ranking={data.ranking}
                  vendors={data.vendors}
                  selectedVendorId={selectedVendorId}
                  onSelect={setSelectedVendorId}
                />
              </div>
            </Reveal>

            <Reveal>
              <div className="flex items-baseline justify-between">
                <SectionLabel>CATEGORY SCORE</SectionLabel>
                <span className="text-sm text-mist">{selectedVendor?.vendor_name ?? 'Select a vendor'}</span>
              </div>
              <div className="mt-3 border border-line bg-surface px-5 py-2">
                <ScoreBreakdownPanel vendorAnalysis={selectedVendor} />
              </div>
              {selectedVendor && (
                <button
                  type="button"
                  onClick={() => setDetailOpen(true)}
                  className="mt-3 inline-flex items-center gap-1 font-mono text-xs tracking-widest text-mist transition-colors hover:text-paper"
                >
                  VIEW VENDOR DETAILS
                  <Icon name="arrowRight" className="h-3 w-3" />
                </button>
              )}
            </Reveal>

            <Reveal>
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.6fr_1fr]">
                <div className="flex min-w-0 flex-col">
                  <SectionLabel>REQUIREMENT COMPLIANCE</SectionLabel>
                  <div className="mt-3 flex-1">
                    <ComplianceHeatmap requirements={requirements} vendors={data.vendors} />
                  </div>
                </div>
                <div className="flex flex-col">
                  <SectionLabel>OVERALL COMPLIANCE</SectionLabel>
                  <div className="mt-3 flex-1">
                    {complianceCounts && <ComplianceDonut counts={complianceCounts} />}
                  </div>
                </div>
              </div>
            </Reveal>

            <Reveal>
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.6fr_1fr]">
                <div>
                  <SectionLabel>TOP RISKS</SectionLabel>
                  <div className="mt-3">
                    <RiskCards vendors={data.vendors} />
                  </div>
                </div>
                <div>
                  <SectionLabel>MISSING INFORMATION</SectionLabel>
                  <div className="mt-3">
                    <MissingInfoSummary vendors={data.vendors} />
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        )}
      </div>

      <VendorDetailDrawer
        vendor={selectedVendor}
        requirements={requirements}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
      />
    </div>
  )
}
