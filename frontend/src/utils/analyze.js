/**
 * Presentation-only helpers for the Analyze dashboard. Everything here
 * derives a display value from the real DashboardResult/Requirement API
 * shapes -- nothing is invented. A field that isn't present in the data
 * renders as null/"NOT PROVIDED" upstream, never a guessed value.
 */

export const MATCH_QUALITY_META = {
  yes: { symbol: '✓', label: 'MET', tone: 'accent' },
  partial: { symbol: '●', label: 'PARTIAL', tone: 'warning' },
  no: { symbol: '×', label: 'NOT MET', tone: 'danger' },
  unknown: { symbol: '—', label: 'MISSING', tone: 'mist' },
}

export const SEVERITY_META = {
  high: { label: 'HIGH', tone: 'danger', rank: 3 },
  medium: { label: 'MEDIUM', tone: 'warning', rank: 2 },
  low: { label: 'LOW', tone: 'mist', rank: 1 },
}

const FIELD_KEYWORDS = [
  [/price/, 'PRICE'],
  [/timeline/, 'TIMELINE'],
  [/sla/, 'SLA'],
  [/warranty/, 'WARRANTY'],
  [/support.*hour|hour.*support/, 'SUPPORT'],
  [/termination/, 'TERMINATION'],
  [/payment/, 'PAYMENT'],
  [/security/, 'SECURITY'],
]

/** Short, generic column/label text for a requirement field path like
 * "pricing.total_price" -- works for the known field set and degrades
 * reasonably for any other field the requirement set might contain. */
export function shortFieldLabel(field) {
  if (!field) return 'REQUIREMENT'
  const lower = field.toLowerCase()
  for (const [pattern, label] of FIELD_KEYWORDS) {
    if (pattern.test(lower)) return label
  }
  const suffix = field.includes('.') ? field.split('.').slice(1).join(' ') : field
  const words = suffix.replace(/_/g, ' ').split(' ').filter(Boolean)
  return (words.slice(0, 2).join(' ') || field).toUpperCase()
}

const OPERATOR_SYMBOLS = {
  lte: '≤',
  gte: '≥',
  eq: '=',
  contains: 'CONTAINS',
  exists: 'REQUIRED',
}

/** "field ≤ value" style label used wherever a requirement is named
 * inline (comparison lists, heatmap tooltips, drawers). */
export function requirementLabel(requirement) {
  if (requirement.requirement_type === 'numeric') {
    const symbol = OPERATOR_SYMBOLS[requirement.operator] ?? requirement.operator
    return `${requirement.field} ${symbol} ${requirement.value}`
  }
  return requirement.field
}

const OPERATOR_TEXT = {
  lte: (v) => `≤ ${v}`,
  gte: (v) => `≥ ${v}`,
  eq: (v) => `= ${v}`,
  contains: (v) => `contains "${v}"`,
  exists: () => 'must be present',
}

/** Human-readable "required" text for a requirement record, from its own
 * stored operator/value -- never derived from a vendor's data. */
export function requiredValueText(requirement) {
  if (!requirement) return 'NOT PROVIDED'
  const fn = OPERATOR_TEXT[requirement.operator]
  return fn ? fn(requirement.value) : String(requirement.value)
}

/** Finds one vendor's result for a given requirement id. */
export function findRequirementResult(vendor, requirementId) {
  return vendor?.requirement_results?.find((r) => r.requirement_id === requirementId) ?? null
}

/** Finds one vendor's requirement result by field path (e.g. looking up
 * "pricing.total_price" for a quick-fact chip), tolerant of the field
 * simply not being part of the current requirement set. */
export function findResultByField(vendor, field) {
  return vendor?.requirement_results?.find((r) => r.field === field) ?? null
}

/** Tallies match_quality across every vendor's requirement_results --
 * a real aggregate of already-computed data, not a new judgment. */
export function tallyComplianceCounts(vendors) {
  const counts = { yes: 0, partial: 0, no: 0, unknown: 0 }
  for (const vendor of vendors) {
    for (const result of vendor.requirement_results ?? []) {
      if (result.match_quality in counts) counts[result.match_quality] += 1
    }
  }
  const total = counts.yes + counts.partial + counts.no + counts.unknown
  return { ...counts, total }
}

/** "{met}/{total} mandatory requirements met" for one vendor, computed
 * directly from its requirement_results rather than string-parsing the
 * decision summary's narrative sentence. */
export function mandatorySummary(vendor) {
  const mandatory = (vendor?.requirement_results ?? []).filter((r) => r.mandatory)
  const met = mandatory.filter((r) => r.matched).length
  return { met, total: mandatory.length }
}

export function sortRisksBySeverity(risks) {
  return [...risks].sort((a, b) => (SEVERITY_META[b.severity]?.rank ?? 0) - (SEVERITY_META[a.severity]?.rank ?? 0))
}
