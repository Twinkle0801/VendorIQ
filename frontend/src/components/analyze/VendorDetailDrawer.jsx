import { useState } from 'react'
import { Drawer } from '../Drawer'
import { Icon } from '../Icon'
import { StatusPill } from '../StatusPill'
import { RequirementsComparison } from '../RequirementsComparison'
import { RiskPanel } from '../RiskPanel'
import { MissingInformation } from '../MissingInformation'
import { formatCurrencyCompact } from '../../utils/format'
import { findResultByField } from '../../utils/analyze'

function Stat({ label, value }) {
  return (
    <div>
      <p className="font-mono text-[11px] tracking-widest text-mist">{label}</p>
      <p className="mt-1 text-base text-paper">{value}</p>
    </div>
  )
}

/**
 * Side drawer for one selected vendor: a compact snapshot first (score,
 * status, quick facts, counts), with the existing per-requirement /
 * per-risk / per-missing-field components reused (each filtered to just
 * this vendor via `vendors={[vendor]}`) behind a "VIEW EVIDENCE" toggle.
 */
export function VendorDetailDrawer({ vendor, requirements, open, onClose }) {
  const [showEvidence, setShowEvidence] = useState(false)

  if (!vendor) return null

  const price = findResultByField(vendor, 'pricing.total_price')
  const timeline = findResultByField(vendor, 'implementation.timeline_weeks')
  const sla = findResultByField(vendor, 'support.sla_uptime_percent')

  const totalReqs = vendor.requirement_results.length
  const passedReqs = vendor.requirement_results.filter((r) => r.matched).length

  const riskCounts = { high: 0, medium: 0, low: 0 }
  for (const risk of vendor.risks) {
    if (risk.severity in riskCounts) riskCounts[risk.severity] += 1
  }

  return (
    <Drawer
      open={open}
      onClose={() => {
        setShowEvidence(false)
        onClose()
      }}
      eyebrow="VENDOR"
      title={vendor.vendor_name}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-end gap-4">
          <span className={`font-mono text-4xl font-semibold ${vendor.disqualified ? 'text-danger' : 'text-accent'}`}>
            {vendor.score_breakdown.overall_score.toFixed(1)}
          </span>
          <StatusPill tone={vendor.disqualified ? 'danger' : 'accent'}>
            <Icon name={vendor.disqualified ? 'xCircle' : 'checkCircle'} className="h-3 w-3" />
            {vendor.disqualified ? 'DISQUALIFIED' : 'QUALIFIED'}
          </StatusPill>
        </div>

        {vendor.disqualified && vendor.disqualification_reasons.length > 0 && (
          <ul className="space-y-1">
            {vendor.disqualification_reasons.map((reason, i) => (
              <li key={i} className="text-sm text-danger">
                {reason}
              </li>
            ))}
          </ul>
        )}

        <div className="grid grid-cols-3 gap-4">
          <Stat label="PRICE" value={price?.vendor_value != null ? formatCurrencyCompact(Number(price.vendor_value)) : 'NOT PROVIDED'} />
          <Stat label="TIMELINE" value={timeline?.vendor_value != null ? `${timeline.vendor_value}w` : 'NOT PROVIDED'} />
          <Stat label="SLA" value={sla?.vendor_value != null ? `${sla.vendor_value}%` : 'NOT PROVIDED'} />
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-line pt-5 sm:grid-cols-3">
          <Stat label="REQUIREMENTS" value={`${passedReqs} / ${totalReqs} PASSED`} />
          <Stat label="RISKS" value={`${riskCounts.high} HIGH · ${riskCounts.medium} MED · ${riskCounts.low} LOW`} />
          <Stat label="MISSING" value={`${vendor.missing_fields.length} ITEM${vendor.missing_fields.length === 1 ? '' : 'S'}`} />
        </div>

        <button
          type="button"
          onClick={() => setShowEvidence((v) => !v)}
          className="border border-accent px-5 py-2.5 font-mono text-xs tracking-widest text-accent transition-colors hover:bg-accent hover:text-accent-ink"
        >
          {showEvidence ? 'HIDE EVIDENCE' : 'VIEW EVIDENCE'}
        </button>

        {showEvidence && (
          <div className="space-y-10 border-t border-line pt-6">
            <div>
              <p className="font-mono text-xs tracking-widest text-mist">REQUIREMENTS</p>
              <div className="mt-3">
                <RequirementsComparison requirements={requirements} vendors={[vendor]} />
              </div>
            </div>
            <div>
              <p className="font-mono text-xs tracking-widest text-mist">RISKS</p>
              <div className="mt-3">
                <RiskPanel vendors={[vendor]} />
              </div>
            </div>
            <div>
              <p className="font-mono text-xs tracking-widest text-mist">MISSING INFORMATION</p>
              <div className="mt-3">
                <MissingInformation vendors={[vendor]} />
              </div>
            </div>
          </div>
        )}
      </div>
    </Drawer>
  )
}
