import { StatusPill } from './StatusPill'
import { formatIndex, formatNumber } from '../utils/format'

const STATUS = {
  success: { label: 'EXTRACTED ✓', tone: 'accent' },
  no_extractable_text: { label: 'NO TEXT ⚠', tone: 'mist' },
  failed: { label: 'FAILED ⚠', tone: 'danger' },
  rejected: { label: 'REJECTED ✕', tone: 'danger' },
}

export function VendorRow({ vendor, index, onRemove, removing }) {
  const status = STATUS[vendor.processing_status] ?? STATUS.failed
  const title = vendor.vendor_name ?? vendor.source_file
  const vendorId = vendor.vendor_id ?? vendor.id

  return (
    <div className="flex flex-col gap-2 border-b border-line py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="flex items-baseline gap-4 sm:gap-6">
        <span className="font-mono text-sm text-mist">{formatIndex(index)}</span>
        <div>
          <p className="text-lg font-medium text-paper">{title}</p>
          <p className="font-mono text-xs text-mist">{vendor.source_file}</p>
        </div>
      </div>
      <div className="flex items-center gap-6 pl-10 sm:pl-0">
        {vendor.processing_status === 'success' && (
          <span className="font-mono text-xs text-mist">
            {vendor.page_count} PG · {formatNumber(vendor.word_count)} WORDS
          </span>
        )}
        <StatusPill tone={status.tone}>{status.label}</StatusPill>
        {onRemove && vendorId && (
          <button
            type="button"
            onClick={() => onRemove(vendor)}
            disabled={removing}
            className="font-mono text-xs tracking-widest text-mist transition-colors hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
            aria-label={`Remove ${title}`}
          >
            {removing ? 'REMOVING…' : 'REMOVE'}
          </button>
        )}
      </div>
    </div>
  )
}
