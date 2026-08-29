import { Icon } from './Icon'
import { StatusPill } from './StatusPill'
import { MATCH_QUALITY_META, shortFieldLabel } from '../utils/analyze'

function ListBlock({ label, items }) {
  if (items.length === 0) return null
  return (
    <div>
      <p className="font-mono text-[11px] tracking-widest text-mist">{label}</p>
      <ul className="mt-3 space-y-2">
        {items.map((item, index) => (
          <li key={index} className="text-sm text-paper">
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function WhyThisVendor({ decisionSummary, vendor }) {
  const { requirements_satisfied, main_strengths, main_risks, missing_information, recommended_next_action } =
    decisionSummary
  const mandatoryResults = (vendor?.requirement_results ?? []).filter((r) => r.mandatory)

  return (
    <div className="border border-line bg-surface px-6 py-7 sm:px-8">
      <p className="flex items-center gap-2 font-mono text-[11px] tracking-widest text-accent">
        <Icon name="info" className="h-3.5 w-3.5" />
        WHY THIS VENDOR
      </p>

      <p className="mt-4 text-sm text-paper">{requirements_satisfied}</p>

      {mandatoryResults.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {mandatoryResults.map((r) => {
            const meta = MATCH_QUALITY_META[r.match_quality] ?? MATCH_QUALITY_META.unknown
            return (
              <StatusPill key={r.requirement_id} tone={r.matched ? 'accent' : 'danger'}>
                {meta.symbol} {shortFieldLabel(r.field)}
              </StatusPill>
            )
          })}
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-3">
        <ListBlock label="STRONGEST ADVANTAGES" items={main_strengths} />
        <ListBlock label="KEY RISKS" items={main_risks} />
        <ListBlock label="MISSING INFORMATION" items={missing_information} />
      </div>

      <div className="mt-8 border-t border-line pt-6">
        <p className="font-mono text-[11px] tracking-widest text-mist">RECOMMENDED NEXT ACTION</p>
        <p className="mt-2 text-base text-paper">{recommended_next_action}</p>
      </div>
    </div>
  )
}
