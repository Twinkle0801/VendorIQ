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

export function formatCurrency(value) {
  if (value == null || Number.isNaN(value)) return null
  return `$${Math.round(value).toLocaleString()}`
}
