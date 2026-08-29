import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState } from '../components/EmptyState'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { WhyThisVendor } from '../components/WhyThisVendor'
import { RiskCards } from '../components/analyze/RiskCards'
import { VendorDetailDrawer } from '../components/analyze/VendorDetailDrawer'
import { AlternativesList } from '../components/decide/AlternativesList'
import { DecisionConfidence } from '../components/decide/DecisionConfidence'
import { RecommendationCard } from '../components/analyze/RecommendationCard'
import { useAnalysis } from '../context/AnalysisContext'
import { api } from '../services/api'

function SectionLabel({ children }) {
  return <p className="font-mono text-[11px] tracking-widest text-mist">{children}</p>
}

function RetryButton({ onRun }) {
  return (
    <button
      type="button"
      onClick={onRun}
      className="border border-accent bg-accent px-5 py-2.5 font-mono text-xs tracking-widest text-accent-ink transition-opacity hover:opacity-90"
    >
      RETRY ANALYSIS
    </button>
  )
}

export function DecidePage() {
  const { status, data, error, runAnalysis } = useAnalysis()
  const [requirements, setRequirements] = useState([])
  const [selectedVendorId, setSelectedVendorId] = useState(null)
  const [detailOpen, setDetailOpen] = useState(false)

  useEffect(() => {
    api.listRequirements().then(setRequirements).catch(() => {})
  }, [])

  const recommendedVendor = data?.vendors.find(
    (v) => v.vendor_id === data.decision_summary.recommended_vendor_id,
  )
  const otherVendors = data
    ? data.ranking
        .filter((id) => id !== recommendedVendor?.vendor_id)
        .map((id) => data.vendors.find((v) => v.vendor_id === id))
        .filter(Boolean)
    : []
  const selectedVendor = data?.vendors.find((v) => v.vendor_id === selectedVendorId)

  function openDetail(vendorId) {
    setSelectedVendorId(vendorId)
    setDetailOpen(true)
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-16 sm:py-24">
      <SectionHeading
        index="03"
        label="DECIDE"
        title={
          <>
            WHO SHOULD
            <br />
            WE CHOOSE?
          </>
        }
        description="A deterministic recommendation, built from weighted scores, requirement compliance, and detected risk -- never guessed."
      />

      <div className="mt-12">
        {status === 'loading' && <p className="font-mono text-xs text-mist">LOADING…</p>}

        {status === 'error' && (
          <EmptyState
            title="DECISION UNAVAILABLE"
            description={error ?? 'Could not reach the backend.'}
            action={<RetryButton onRun={runAnalysis} />}
          />
        )}

        {status === 'empty' && (
          <EmptyState
            title="NO DECISION DATA YET"
            description="Upload proposals and complete analysis to generate a procurement decision."
            action={
              <Link
                to="/analyze"
                className="inline-block border border-accent px-5 py-2.5 font-mono text-xs tracking-widest text-accent transition-colors hover:bg-accent hover:text-accent-ink"
              >
                GO TO ANALYZE
              </Link>
            }
          />
        )}

        {status === 'running' && (
          <EmptyState
            title="ANALYSIS IN PROGRESS"
            description="An analysis is currently running. This decision will update automatically once it completes."
            action={
              <Link
                to="/analyze"
                className="inline-block border border-line px-5 py-2.5 font-mono text-xs tracking-widest text-mist transition-colors hover:border-accent hover:text-accent"
              >
                VIEW PROGRESS
              </Link>
            }
          />
        )}

        {status === 'ready' && data && (
          <div className="space-y-10">
            <RecommendationCard
              decisionSummary={data.decision_summary}
              vendor={recommendedVendor}
              footer={null}
            />

            <Reveal>
              <WhyThisVendor decisionSummary={data.decision_summary} vendor={recommendedVendor} />
            </Reveal>

            <DecisionConfidence vendors={data.vendors} recommendedVendor={recommendedVendor} />

            <Reveal>
              <SectionLabel>{recommendedVendor ? 'KEY RISKS' : 'DETECTED RISKS'}</SectionLabel>
              <div className="mt-3">
                <RiskCards vendors={recommendedVendor ? [recommendedVendor] : data.vendors} />
              </div>
            </Reveal>

            <Reveal>
              <SectionLabel>{recommendedVendor ? 'ALTERNATIVES' : 'ALL VENDORS'}</SectionLabel>
              <p className="mt-1 text-xs text-mist">
                {recommendedVendor
                  ? 'Why the other evaluated vendors rank below the recommendation.'
                  : 'No vendor satisfied every mandatory requirement.'}
              </p>
              <div className="mt-3">
                <AlternativesList
                  vendors={otherVendors}
                  recommendedVendor={recommendedVendor}
                  onSelect={openDetail}
                />
              </div>
            </Reveal>

            <Reveal>
              <div className="flex flex-wrap gap-4 border-t border-line pt-8">
                <Link
                  to="/decide/export"
                  className="border border-accent bg-accent px-5 py-2.5 font-mono text-xs tracking-widest text-accent-ink transition-opacity hover:opacity-90"
                >
                  EXPORT DECISION
                </Link>
                <Link
                  to="/analyze"
                  className="border border-line px-5 py-2.5 font-mono text-xs tracking-widest text-paper transition-colors hover:border-accent hover:text-accent"
                >
                  REVIEW FULL ANALYSIS
                </Link>
                <Link
                  to="/"
                  className="border border-line px-5 py-2.5 font-mono text-xs tracking-widest text-mist transition-colors hover:border-accent hover:text-accent"
                >
                  BACK TO VENDORS
                </Link>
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
