import { AnimatedNumber } from './AnimatedNumber'
import { StatusPill } from './StatusPill'

export function DecisionHero({ decisionSummary }) {
  const { recommended_vendor_name, overall_score } = decisionSummary

  if (!recommended_vendor_name) {
    return (
      <div className="border-t border-line py-10">
        <p className="font-mono text-xs tracking-widest text-danger">NO QUALIFIED VENDOR</p>
        <p className="mt-2 max-w-md text-sm text-mist">
          Every vendor violates at least one mandatory requirement. No recommendation can be made.
        </p>
      </div>
    )
  }

  return (
    <div className="border-t border-line py-10">
      <p className="font-mono text-xs tracking-widest text-mist">RECOMMENDED VENDOR</p>
      <h2 className="mt-3 text-4xl font-semibold text-paper sm:text-5xl">
        {recommended_vendor_name}
      </h2>
      <div className="mt-6 flex flex-wrap items-end gap-6">
        <div>
          <span className="font-mono text-6xl font-semibold text-accent sm:text-7xl">
            <AnimatedNumber value={overall_score ?? 0} decimals={1} />
          </span>
          <p className="mt-1 font-mono text-xs tracking-widest text-mist">OVERALL SCORE</p>
        </div>
        <StatusPill tone="accent">QUALIFIED ✓</StatusPill>
      </div>
    </div>
  )
}
