import { formatNumber } from '../utils/format'

const STATUS_META = {
  success: {
    icon: '✓',
    label: 'Processed',
    tone: 'border-emerald-200 bg-emerald-50',
    badge: 'text-emerald-700',
  },
  no_extractable_text: {
    icon: '⚠',
    label: 'No extractable text',
    tone: 'border-amber-200 bg-amber-50',
    badge: 'text-amber-700',
  },
  failed: {
    icon: '⚠',
    label: 'Processing failed',
    tone: 'border-red-200 bg-red-50',
    badge: 'text-red-700',
  },
  rejected: {
    icon: '✗',
    label: 'Rejected',
    tone: 'border-red-200 bg-red-50',
    badge: 'text-red-700',
  },
}

export function VendorResultCard({ result }) {
  const meta = STATUS_META[result.processing_status] ?? STATUS_META.failed
  const title = result.vendor_name ?? result.source_file

  return (
    <div className={`rounded-lg border p-4 ${meta.tone}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate font-medium text-slate-900">{title}</p>
          {title !== result.source_file && (
            <p className="truncate text-sm text-slate-500">{result.source_file}</p>
          )}
        </div>
        <span className={`shrink-0 text-sm font-semibold ${meta.badge}`}>
          {meta.icon} {meta.label}
        </span>
      </div>

      {result.processing_status === 'success' && (
        <p className="mt-2 text-sm text-slate-600">
          {result.page_count} {result.page_count === 1 ? 'page' : 'pages'} ·{' '}
          {formatNumber(result.word_count)} words
        </p>
      )}

      {result.message && result.processing_status !== 'success' && (
        <p className="mt-2 text-sm text-slate-600">{result.message}</p>
      )}
    </div>
  )
}
