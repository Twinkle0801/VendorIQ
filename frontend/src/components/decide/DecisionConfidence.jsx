import { Reveal } from '../Reveal'
import { mandatorySummary } from '../../utils/analyze'

/**
 * Three real, derived facts standing in for a "confidence score" the
 * backend does not compute: the score margin over the best remaining
 * qualified alternative, the recommended vendor's mandatory-requirement
 * ratio, and how many of the evaluated vendors qualified at all. Nothing
 * here is a new judgment -- each number is a direct read or subtraction
 * over values already in the DashboardResult.
 */
export function DecisionConfidence({ vendors, recommendedVendor }) {
  if (!recommendedVendor) return null

  const qualified = vendors.filter((v) => !v.disqualified)
  const runnerUp = qualified
    .filter((v) => v.vendor_id !== recommendedVendor.vendor_id)
    .sort((a, b) => b.score_breakdown.overall_score - a.score_breakdown.overall_score)[0]

  const margin = runnerUp
    ? recommendedVendor.score_breakdown.overall_score - runnerUp.score_breakdown.overall_score
    : null

  const { met, total } = mandatorySummary(recommendedVendor)

  return (
    <Reveal className="border border-line bg-surface px-6 py-6 sm:px-8">
      <p className="font-mono text-[11px] tracking-widest text-mist">DECISION CONFIDENCE</p>
      <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-3">
        <div>
          <p className="font-mono text-2xl font-semibold text-accent sm:text-3xl">
            {runnerUp ? `+${margin.toFixed(1)}` : '—'}
          </p>
          <p className="mt-1 font-mono text-[10px] tracking-widest text-mist">
            {runnerUp ? `POINTS AHEAD OF ${runnerUp.vendor_name.toUpperCase()}` : 'ONLY QUALIFIED VENDOR'}
          </p>
        </div>
        <div>
          <p className="font-mono text-2xl font-semibold text-paper sm:text-3xl">
            {total > 0 ? `${met}/${total}` : '—'}
          </p>
          <p className="mt-1 font-mono text-[10px] tracking-widest text-mist">MANDATORY REQUIREMENTS MET</p>
        </div>
        <div>
          <p className="font-mono text-2xl font-semibold text-paper sm:text-3xl">
            {qualified.length}/{vendors.length}
          </p>
          <p className="mt-1 font-mono text-[10px] tracking-widest text-mist">VENDORS QUALIFIED</p>
        </div>
      </div>
    </Reveal>
  )
}
