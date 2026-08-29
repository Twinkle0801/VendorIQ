const OPERATOR_SYMBOLS = {
  lte: '≤',
  gte: '≥',
  eq: '=',
  contains: 'CONTAINS',
  exists: 'REQUIRED',
}

function requirementLabel(requirement) {
  if (requirement.requirement_type === 'numeric') {
    const symbol = OPERATOR_SYMBOLS[requirement.operator] ?? requirement.operator
    return `${requirement.field} ${symbol} ${requirement.value}`
  }
  return requirement.field
}

function MatchMark({ result }) {
  if (!result) {
    return <span className="font-mono text-xs text-mist">— NO DATA</span>
  }

  if (result.match_quality === 'partial') {
    return <span className="font-mono text-xs text-accent/80">◐ PARTIAL</span>
  }

  const matched = result.matched
  return (
    <span className={`font-mono text-xs ${matched ? 'text-accent' : 'text-danger'}`}>
      {matched ? '✓' : '✕'} {result.vendor_value ?? (matched ? 'YES' : 'NO')}
    </span>
  )
}

export function RequirementsComparison({ requirements, vendors }) {
  if (requirements.length === 0) {
    return <p className="py-8 font-mono text-xs text-mist">NO REQUIREMENTS DEFINED</p>
  }

  return (
    <div className="divide-y divide-line border-t border-line">
      {requirements.map((requirement) => (
        <div key={requirement.id} className="py-5">
          <p className="font-mono text-xs tracking-widest text-paper">
            {requirementLabel(requirement)}
            {requirement.mandatory && <span className="ml-2 text-accent">MANDATORY</span>}
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {vendors.map((vendor) => {
              const result = vendor.requirement_results.find(
                (r) => r.requirement_id === requirement.id,
              )
              return (
                <div key={vendor.vendor_id} className="text-sm">
                  <p className="text-paper">{vendor.vendor_name}</p>
                  <div className="mt-1 flex items-baseline gap-2">
                    <MatchMark result={result} />
                  </div>
                  {result?.evidence_snippet && (
                    <p className="mt-1 text-xs text-mist">"{result.evidence_snippet}"</p>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
