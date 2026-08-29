export function formatBytes(bytes) {
  if (bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const value = bytes / 1024 ** exponent
  return `${exponent === 0 ? value : value.toFixed(1)} ${units[exponent]}`
}

export function formatNumber(value) {
  return value.toLocaleString()
}

export function formatScore(value) {
  return value.toFixed(1)
}

export function formatIndex(index) {
  return String(index + 1).padStart(2, '0')
}

/** Compact currency for dense UI ("$940K", "$1.15M"). Falls back to a
 * plain dollar amount below $10K, where compacting would lose precision
 * that matters (e.g. "$8K" hiding an $8,400 price). */
export function formatCurrencyCompact(value) {
  if (value == null || Number.isNaN(value)) return null
  const abs = Math.abs(value)
  if (abs >= 1_000_000) return `$${(value / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M`
  if (abs >= 10_000) return `$${Math.round(value / 1000)}K`
  return `$${value.toLocaleString()}`
}

export function formatCurrency(value) {
  if (value == null || Number.isNaN(value)) return null
  return `$${Math.round(value).toLocaleString()}`
}
