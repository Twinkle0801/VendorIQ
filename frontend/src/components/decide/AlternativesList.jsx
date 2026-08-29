import { Reveal } from '../Reveal'
import { StatusPill } from '../StatusPill'
import { formatCurrencyCompact } from '../../utils/format'
import { findResultByField } from '../../utils/analyze'

/** One honest, derived reason per vendor: its own disqualification reasons
 * if disqualified, otherwise the real score gap versus the recommended
 * vendor -- never a fabricated explanation. */
function AlternativeRow({ vendor, recommendedVendor, onSelect, delay }) {
  const price = findResultByField(vendor, 'pricing.total_price')
  const priceLabel = price?.vendor_value != null ? formatCurrencyCompact(Number(price.vendor_value)) : null

  const reason = vendor.disqualified
    ? vendor.disqualification_reasons.join(' · ')
    : recommendedVendor
      ? `${(recommendedVendor.score_breakdown.overall_score - vendor.score_breakdown.overall_score).toFixed(1)} points below the recommended vendor`
      : null

  return (
    <Reveal delay={delay}>
      <button
        type="button"
        onClick={() => onSelect(vendor.vendor_id)}
        className="flex w-full items-start justify-between gap-4 border-b border-line px-1 py-4 text-left transition-colors last:border-b-0 hover:bg-line/20"
      >
        <div className="min-w-0">
          <p className="truncate text-base text-paper/90">{vendor.vendor_name}</p>
          {reason && <p className="mt-1 max-w-md truncate text-xs text-mist">{reason}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {priceLabel && <span className="font-mono text-xs text-mist">{priceLabel}</span>}
          <span className={`font-mono text-sm font-semibold ${vendor.disqualified ? 'text-danger' : 'text-paper'}`}>
            {vendor.score_breakdown.overall_score.toFixed(1)}
          </span>
          <StatusPill tone={vendor.disqualified ? 'danger' : 'mist'}>
            {vendor.disqualified ? 'DISQUALIFIED' : 'QUALIFIED'}
          </StatusPill>
        </div>
      </button>
    </Reveal>
  )
}

/** Compact, click-to-drill-down list of every vendor other than the
 * recommended one (or, when nobody qualified, every vendor) -- answers
 * "why weren't the others selected" without duplicating RankingChart. */
export function AlternativesList({ vendors, recommendedVendor, onSelect }) {
  if (vendors.length === 0) {
    return <p className="py-8 font-mono text-xs text-mist">NO OTHER VENDORS</p>
  }
  return (
    <div className="border border-line bg-surface px-5">
      {vendors.map((vendor, index) => (
        <AlternativeRow
          key={vendor.vendor_id}
          vendor={vendor}
          recommendedVendor={recommendedVendor}
          onSelect={onSelect}
          delay={index * 0.04}
        />
      ))}
    </div>
  )
}
