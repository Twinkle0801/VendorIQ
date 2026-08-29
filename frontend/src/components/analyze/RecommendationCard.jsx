import { Link } from 'react-router-dom'
import { AnimatedNumber } from '../AnimatedNumber'
import { Icon } from '../Icon'
import { Reveal } from '../Reveal'
import { StatusPill } from '../StatusPill'
import { formatCurrencyCompact } from '../../utils/format'
import { findResultByField, mandatorySummary } from '../../utils/analyze'

function QuickFact({ label, value }) {
  if (value == null) return null
  return (
    <div>
      <p className="text-lg font-semibold text-paper">{value}</p>
      <p className="mt-0.5 font-mono text-[10px] tracking-widest text-mist">{label}</p>
    </div>
  )
}

export function RecommendationCard({ decisionSummary, vendor, footer }) {
  if (!decisionSummary?.recommended_vendor_id || !vendor) {
    return (
      <Reveal className="border border-danger/40 bg-surface px-6 py-7 sm:px-8">
        <p className="flex items-center gap-2 font-mono text-xs tracking-widest text-danger">
          <Icon name="xCircle" className="h-4 w-4" />
          NO QUALIFIED VENDOR
        </p>
        <p className="mt-3 max-w-lg text-sm text-mist">
          {decisionSummary?.requirements_satisfied ??
            'Every vendor violates at least one mandatory requirement. No recommendation can be made.'}
        </p>
      </Reveal>
    )
  }

  const price = findResultByField(vendor, 'pricing.total_price')
  const timeline = findResultByField(vendor, 'implementation.timeline_weeks')
  const sla = findResultByField(vendor, 'support.sla_uptime_percent')
  const warranty = findResultByField(vendor, 'support.warranty_months')
  const { met, total } = mandatorySummary(vendor)
  const allMandatoryMet = total > 0 && met === total
  const whyLine = decisionSummary.main_strengths?.[0] ?? null

  return (
    <Reveal className="border border-accent/40 bg-surface px-6 py-7 sm:px-8">
      <p className="font-mono text-[11px] tracking-widest text-mist">RECOMMENDED VENDOR</p>

      <h2 className="mt-1.5 text-3xl font-semibold leading-tight text-paper sm:text-[2.5rem]">
        {vendor.vendor_name}
      </h2>

      <div className="mt-4 flex flex-wrap items-center gap-4">
        <span className="font-mono text-5xl font-semibold text-accent sm:text-6xl">
          <AnimatedNumber value={vendor.score_breakdown.overall_score} decimals={1} />
        </span>
        <StatusPill tone="accent">
          <Icon name="checkCircle" className="h-3 w-3" />
          QUALIFIED
        </StatusPill>
      </div>

      {whyLine && <p className="mt-3 max-w-md text-sm text-paper/80">{whyLine}</p>}

      <div className="mt-6 flex flex-wrap gap-x-8 gap-y-3">
        <QuickFact label="TOTAL COST" value={price?.vendor_value != null ? formatCurrencyCompact(Number(price.vendor_value)) : null} />
        <QuickFact label="TIMELINE" value={timeline?.vendor_value != null ? `${timeline.vendor_value}w` : null} />
        <QuickFact label="SLA" value={sla?.vendor_value != null ? `${sla.vendor_value}%` : null} />
        <QuickFact label="WARRANTY" value={warranty?.vendor_value != null ? `${warranty.vendor_value}mo` : null} />
      </div>

      <p
        className={`mt-5 flex items-center gap-1.5 font-mono text-xs tracking-widest ${allMandatoryMet ? 'text-accent' : 'text-mist'}`}
      >
        {allMandatoryMet && <Icon name="checkCircle" className="h-3.5 w-3.5" />}
        {total > 0
          ? allMandatoryMet
            ? 'ALL MANDATORY REQUIREMENTS MET'
            : `${met} OF ${total} MANDATORY REQUIREMENTS MET`
          : decisionSummary.requirements_satisfied.toUpperCase()}
      </p>

      <div className="mt-6">
        {footer !== undefined ? (
          footer
        ) : (
          <Link
            to="/decide"
            className="inline-flex items-center gap-1.5 border border-accent px-5 py-2.5 font-mono text-xs tracking-widest text-accent transition-colors hover:bg-accent hover:text-accent-ink"
          >
            VIEW DECISION
            <Icon name="arrowRight" className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
    </Reveal>
  )
}
