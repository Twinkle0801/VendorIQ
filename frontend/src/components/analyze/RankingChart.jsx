import { motion, useReducedMotion } from 'motion/react'
import { Icon } from '../Icon'
import { formatCurrencyCompact, formatIndex } from '../../utils/format'
import { findResultByField } from '../../utils/analyze'

function RankingRow({ vendor, index, selected, onSelect, delay }) {
  const reduceMotion = useReducedMotion()
  const price = findResultByField(vendor, 'pricing.total_price')
  const priceLabel = price?.vendor_value != null ? formatCurrencyCompact(Number(price.vendor_value)) : null
  const tone = vendor.disqualified ? 'danger' : 'accent'
  const isTop = index === 0 && !vendor.disqualified

  return (
    <button
      type="button"
      onClick={() => onSelect(vendor.vendor_id)}
      className={`flex w-full items-center gap-4 rounded-sm px-3 py-3.5 text-left transition-colors ${
        selected ? 'bg-line/40' : isTop ? 'bg-accent/6 hover:bg-accent/10' : 'hover:bg-line/20'
      }`}
    >
      <span className="flex w-6 shrink-0 items-center justify-center font-mono text-sm text-mist">
        {isTop ? <Icon name="star" className="h-3.5 w-3.5 fill-accent text-accent" /> : formatIndex(index)}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className={`truncate text-base sm:text-lg ${isTop ? 'font-semibold text-paper' : 'font-medium text-paper/90'}`}>
            {vendor.vendor_name}
          </p>
          <div className="flex shrink-0 items-baseline gap-3">
            {priceLabel && <span className="font-mono text-xs text-mist">{priceLabel}</span>}
            <span className={`font-mono text-base font-semibold ${tone === 'accent' ? 'text-accent' : 'text-danger'}`}>
              {vendor.score_breakdown.overall_score.toFixed(1)}
            </span>
          </div>
        </div>
        <div className="mt-2 h-1.5 w-full rounded-full bg-line">
          <motion.div
            className={`h-1.5 rounded-full ${tone === 'accent' ? 'bg-accent' : 'bg-danger'}`}
            initial={reduceMotion ? false : { width: 0 }}
            animate={{ width: `${Math.min(Math.max(vendor.score_breakdown.overall_score, 0), 100)}%` }}
            transition={{ duration: 0.7, delay, ease: [0.16, 1, 0.3, 1] }}
          />
        </div>
      </div>

      <span className={`shrink-0 ${vendor.disqualified ? 'text-danger' : 'text-accent'}`}>
        <Icon name={vendor.disqualified ? 'xCircle' : 'checkCircle'} className="h-4 w-4" />
        <span className="sr-only">{vendor.disqualified ? 'Disqualified' : 'Qualified'}</span>
      </span>
    </button>
  )
}

export function RankingChart({ ranking, vendors, selectedVendorId, onSelect }) {
  const byId = Object.fromEntries(vendors.map((v) => [v.vendor_id, v]))

  return (
    <div className="border border-line bg-surface p-2">
      {ranking.map((vendorId, index) => {
        const vendor = byId[vendorId]
        if (!vendor) return null
        return (
          <RankingRow
            key={vendorId}
            vendor={vendor}
            index={index}
            selected={vendorId === selectedVendorId}
            onSelect={onSelect}
            delay={index * 0.04}
          />
        )
      })}
    </div>
  )
}
