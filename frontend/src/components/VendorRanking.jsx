import { AnimatedNumber } from './AnimatedNumber'
import { Reveal } from './Reveal'
import { formatIndex } from '../utils/format'

export function VendorRanking({ ranking, vendors }) {
  const byId = Object.fromEntries(vendors.map((v) => [v.vendor_id, v]))

  return (
    <div className="border-t border-line">
      {ranking.map((vendorId, index) => {
        const vendor = byId[vendorId]
        if (!vendor) return null

        return (
          <Reveal key={vendorId} delay={index * 0.05} className="border-b border-line py-6">
            <div className="flex items-start justify-between gap-6">
              <div className="flex items-start gap-4 sm:gap-6">
                <span className="font-mono text-2xl text-mist">{formatIndex(index)}</span>
                <div>
                  <p className="text-2xl font-medium text-paper sm:text-3xl">
                    {vendor.vendor_name}
                  </p>
                  {vendor.disqualified && vendor.disqualification_reasons.length > 0 && (
                    <p className="mt-2 max-w-md text-sm text-danger">
                      {vendor.disqualification_reasons.join(' · ')}
                    </p>
                  )}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p
                  className={`font-mono text-3xl font-semibold sm:text-4xl ${
                    vendor.disqualified ? 'text-danger' : 'text-accent'
                  }`}
                >
                  <AnimatedNumber value={vendor.score_breakdown.overall_score} decimals={1} />
                </p>
                <p
                  className={`mt-1 font-mono text-[11px] tracking-widest ${
                    vendor.disqualified ? 'text-danger' : 'text-accent'
                  }`}
                >
                  {vendor.disqualified ? 'DISQUALIFIED' : 'QUALIFIED'}
                </p>
              </div>
            </div>
          </Reveal>
        )
      })}
    </div>
  )
}
