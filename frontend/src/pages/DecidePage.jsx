import { Link } from 'react-router-dom'
import { DecisionHero } from '../components/DecisionHero'
import { EmptyState } from '../components/EmptyState'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { VendorRanking } from '../components/VendorRanking'
import { WhyThisVendor } from '../components/WhyThisVendor'
import { useDashboard } from '../hooks/useDashboard'

export function DecidePage() {
  const { status, data, error } = useDashboard()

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

      <div className="mt-4">
        {status === 'loading' && <p className="font-mono text-xs text-mist">LOADING…</p>}

        {status === 'error' && (
          <EmptyState
            title="DECISION UNAVAILABLE"
            description={error ?? 'Could not reach the backend.'}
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

        {status === 'ready' && data && (
          <div>
            <Reveal>
              <DecisionHero decisionSummary={data.decision_summary} />
            </Reveal>
            <Reveal delay={0.05}>
              <WhyThisVendor decisionSummary={data.decision_summary} />
            </Reveal>
            <div className="mt-4">
              <p className="font-mono text-xs tracking-widest text-mist">VENDOR RANKING</p>
              <VendorRanking ranking={data.ranking} vendors={data.vendors} />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
