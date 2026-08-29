import { useState } from 'react'
import { Drawer } from '../Drawer'
import { Icon } from '../Icon'
import { Reveal } from '../Reveal'
import { RiskPanel } from '../RiskPanel'
import { SEVERITY_META, sortRisksBySeverity } from '../../utils/analyze'

const BORDER_TONE = {
  danger: 'border-l-danger',
  warning: 'border-l-warning',
  mist: 'border-l-line',
}

const ICON_TONE = {
  danger: 'text-danger',
  warning: 'text-warning',
  mist: 'text-mist',
}

const MAX_CARDS = 5

function RiskCard({ risk, vendorName, onOpen, delay }) {
  const meta = SEVERITY_META[risk.severity] ?? SEVERITY_META.low
  return (
    <Reveal delay={delay}>
      <button
        type="button"
        onClick={() => onOpen(risk)}
        className={`flex w-full items-start gap-3 border border-line border-l-[3px] bg-surface p-4 text-left transition-colors hover:bg-line/20 ${BORDER_TONE[meta.tone]}`}
      >
        <Icon name="alertTriangle" className={`mt-0.5 h-4 w-4 shrink-0 ${ICON_TONE[meta.tone]}`} />
        <div className="min-w-0">
          <p className="line-clamp-2 text-sm text-paper">{risk.description}</p>
          <p className="mt-1.5 truncate text-xs text-mist">{vendorName}</p>
        </div>
      </button>
    </Reveal>
  )
}

function RiskDetail({ risk, vendorName }) {
  const meta = SEVERITY_META[risk.severity] ?? SEVERITY_META.low
  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-[11px] tracking-widest text-mist">VENDOR</p>
        <p className="mt-1 text-base text-paper">{vendorName}</p>
      </div>
      <div>
        <p className="font-mono text-[11px] tracking-widest text-mist">CATEGORY</p>
        <p className="mt-1 text-base text-paper">{risk.category.toUpperCase()}</p>
      </div>
      <div>
        <p className="font-mono text-[11px] tracking-widest text-mist">SEVERITY</p>
        <p className={`mt-1 flex items-center gap-1.5 font-mono text-sm tracking-widest ${ICON_TONE[meta.tone]}`}>
          <Icon name="alertTriangle" className="h-3.5 w-3.5" />
          {meta.label}
        </p>
      </div>
      <div>
        <p className="font-mono text-[11px] tracking-widest text-mist">DESCRIPTION</p>
        <p className="mt-1 text-sm text-paper">{risk.description}</p>
      </div>
      <div>
        <p className="font-mono text-[11px] tracking-widest text-mist">EVIDENCE</p>
        <p className="mt-1 text-sm text-mist">
          {risk.evidence_snippet ? `"${risk.evidence_snippet}"` : 'NOT PROVIDED'}
        </p>
      </div>
      <div>
        <p className="font-mono text-[11px] tracking-widest text-mist">SOURCE</p>
        <p className="mt-1 text-sm text-mist">
          {risk.source === 'ai-detected' ? 'AI-detected' : 'Rule-based'}
        </p>
      </div>
    </div>
  )
}

/**
 * Top risks as compact cards (severity-sorted, capped at MAX_CARDS) instead
 * of the full text wall -- clicking a card, or "view all", opens a drawer
 * for the full detail/list (the latter reuses the existing RiskPanel as-is).
 */
export function RiskCards({ vendors }) {
  const [openRisk, setOpenRisk] = useState(null)
  const [showAll, setShowAll] = useState(false)

  const vendorNames = Object.fromEntries(vendors.map((v) => [v.vendor_id, v.vendor_name]))
  const risks = sortRisksBySeverity(vendors.flatMap((v) => v.risks))

  if (risks.length === 0) {
    return <p className="py-8 font-mono text-xs text-mist">NO RISKS DETECTED</p>
  }

  const shown = risks.slice(0, MAX_CARDS)
  const remaining = risks.length - shown.length

  return (
    <div>
      <div className="space-y-2">
        {shown.map((risk, index) => (
          <RiskCard
            key={index}
            risk={risk}
            vendorName={vendorNames[risk.vendor_id] ?? risk.vendor_id}
            onOpen={setOpenRisk}
            delay={index * 0.04}
          />
        ))}
      </div>

      {remaining > 0 && (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="mt-3 inline-flex items-center gap-1 font-mono text-xs tracking-widest text-mist transition-colors hover:text-paper"
        >
          VIEW ALL RISKS ({risks.length})
          <Icon name="arrowRight" className="h-3 w-3" />
        </button>
      )}

      <Drawer
        open={openRisk != null}
        onClose={() => setOpenRisk(null)}
        eyebrow="RISK"
        title={openRisk ? vendorNames[openRisk.vendor_id] ?? 'Vendor' : ''}
      >
        {openRisk && (
          <RiskDetail risk={openRisk} vendorName={vendorNames[openRisk.vendor_id] ?? openRisk.vendor_id} />
        )}
      </Drawer>

      <Drawer open={showAll} onClose={() => setShowAll(false)} eyebrow="RISKS" title="All Detected Risks">
        <RiskPanel vendors={vendors} />
      </Drawer>
    </div>
  )
}
