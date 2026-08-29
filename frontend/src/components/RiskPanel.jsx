const SEVERITY_ORDER = ['high', 'medium', 'low']

const SEVERITY_TONE = {
  high: 'text-danger',
  medium: 'text-accent',
  low: 'text-mist',
}

export function RiskPanel({ vendors }) {
  const vendorNames = Object.fromEntries(vendors.map((v) => [v.vendor_id, v.vendor_name]))
  const risks = vendors.flatMap((v) => v.risks)

  if (risks.length === 0) {
    return <p className="py-8 font-mono text-xs text-mist">NO RISKS DETECTED</p>
  }

  return (
    <div className="border-t border-line">
      {SEVERITY_ORDER.filter((severity) => risks.some((r) => r.severity === severity)).map(
        (severity) => (
          <div key={severity} className="border-b border-line py-5">
            <p className={`font-mono text-xs tracking-widest ${SEVERITY_TONE[severity]}`}>
              {severity.toUpperCase()}
            </p>
            <div className="mt-3 space-y-4">
              {risks
                .filter((r) => r.severity === severity)
                .map((risk, index) => (
                  <div key={index}>
                    <p className="text-sm text-paper">
                      {risk.description}{' '}
                      <span className="font-mono text-xs text-mist">
                        · {vendorNames[risk.vendor_id] ?? risk.vendor_id} · {risk.category.toUpperCase()}
                      </span>
                    </p>
                    {risk.evidence_snippet && (
                      <p className="mt-1 text-xs text-mist">"{risk.evidence_snippet}"</p>
                    )}
                  </div>
                ))}
            </div>
          </div>
        ),
      )}
    </div>
  )
}
