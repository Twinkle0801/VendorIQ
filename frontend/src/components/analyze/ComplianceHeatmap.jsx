import { useState } from 'react'
import { Drawer } from '../Drawer'
import { StatusPill } from '../StatusPill'
import {
  findRequirementResult,
  MATCH_QUALITY_META,
  requiredValueText,
  requirementLabel,
  shortFieldLabel,
} from '../../utils/analyze'

const CELL_TONE_CLASSES = {
  accent: 'text-accent',
  warning: 'text-warning',
  danger: 'text-danger',
  mist: 'text-mist',
}

function Cell({ vendor, requirement, onOpen }) {
  const result = findRequirementResult(vendor, requirement.id)
  const quality = result?.match_quality ?? 'unknown'
  const meta = MATCH_QUALITY_META[quality]

  return (
    <td className="p-0 text-center">
      <button
        type="button"
        onClick={() => onOpen({ vendor, requirement, result })}
        title={`${requirementLabel(requirement)} — ${meta.label}`}
        aria-label={`${vendor.vendor_name}, ${requirementLabel(requirement)}: ${meta.label}`}
        className={`flex h-11 w-full items-center justify-center text-base transition-colors hover:bg-line/40 ${CELL_TONE_CLASSES[meta.tone]}`}
      >
        {meta.symbol}
      </button>
    </td>
  )
}

function RequirementDetail({ cell }) {
  const { vendor, requirement, result } = cell
  const quality = result?.match_quality ?? 'unknown'
  const meta = MATCH_QUALITY_META[quality]
  const actual = result?.vendor_value ?? result?.evidence_snippet ?? null

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-[11px] tracking-widest text-mist">VENDOR</p>
        <p className="mt-1 text-base text-paper">{vendor.vendor_name}</p>
      </div>

      <div>
        <p className="font-mono text-[11px] tracking-widest text-mist">REQUIRED</p>
        <p className="mt-1 text-base text-paper">{requiredValueText(requirement)}</p>
        {requirement.mandatory && (
          <span className="mt-2 inline-block font-mono text-[10px] tracking-widest text-accent">
            MANDATORY
          </span>
        )}
      </div>

      <div>
        <p className="font-mono text-[11px] tracking-widest text-mist">VENDOR VALUE</p>
        <p className="mt-1 text-base text-paper">
          {result?.vendor_value != null ? String(result.vendor_value) : 'NOT PROVIDED'}
        </p>
      </div>

      <div>
        <p className="font-mono text-[11px] tracking-widest text-mist">STATUS</p>
        <div className="mt-2">
          <StatusPill tone={meta.tone}>
            {meta.symbol} {meta.label}
          </StatusPill>
        </div>
      </div>

      <div>
        <p className="font-mono text-[11px] tracking-widest text-mist">EVIDENCE</p>
        <p className="mt-1 text-sm text-mist">
          {result?.evidence_snippet ? `"${result.evidence_snippet}"` : 'NOT PROVIDED'}
        </p>
      </div>

      <div>
        <p className="font-mono text-[11px] tracking-widest text-mist">MATCH METHOD</p>
        <p className="mt-1 text-sm text-mist">
          {requirement.requirement_type === 'numeric' ? 'Deterministic comparison' : 'AI-assisted match'}
        </p>
      </div>

      {!actual && quality === 'unknown' && (
        <p className="text-sm text-mist">
          No information relevant to this requirement was found in the proposal.
        </p>
      )}
    </div>
  )
}

/**
 * Rows = vendors, columns = requirements. Cells show only a status symbol
 * -- evidence is progressive disclosure via a drawer, never inline, so the
 * matrix stays scannable at a glance.
 */
export function ComplianceHeatmap({ requirements, vendors }) {
  const [activeCell, setActiveCell] = useState(null)

  if (requirements.length === 0) {
    return <p className="py-8 font-mono text-xs text-mist">NO REQUIREMENTS DEFINED</p>
  }

  return (
    <div className="border border-line bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full min-w-160 border-collapse text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 border-b border-line bg-surface px-4 py-3 text-left font-mono text-[11px] tracking-widest text-mist">
                VENDOR
              </th>
              {requirements.map((requirement) => (
                <th
                  key={requirement.id}
                  className="min-w-21 border-b border-line px-2 py-3 text-center font-mono text-[10px] tracking-widest text-mist"
                  title={requirementLabel(requirement)}
                >
                  {shortFieldLabel(requirement.field)}
                  {requirement.mandatory && <span className="ml-1 text-accent">*</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {vendors.map((vendor, index) => (
              <tr key={vendor.vendor_id} className={index % 2 === 1 ? 'bg-ink/40' : undefined}>
                <td className="sticky left-0 z-10 bg-inherit px-4 py-2.5 text-left">
                  <div className="max-w-40 truncate text-sm text-paper">{vendor.vendor_name}</div>
                </td>
                {requirements.map((requirement) => (
                  <Cell
                    key={requirement.id}
                    vendor={vendor}
                    requirement={requirement}
                    onOpen={setActiveCell}
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-2 font-mono text-[10px] tracking-widest text-mist">
        <span className="text-accent">✓ Met</span>
        <span className="text-warning">● Partial</span>
        <span className="text-danger">× Not Met</span>
        <span>— Missing</span>
        <span className="text-accent">* Mandatory</span>
      </div>

      <Drawer
        open={activeCell != null}
        onClose={() => setActiveCell(null)}
        eyebrow="REQUIREMENT"
        title={activeCell ? requirementLabel(activeCell.requirement) : ''}
      >
        {activeCell && <RequirementDetail cell={activeCell} />}
      </Drawer>
    </div>
  )
}
