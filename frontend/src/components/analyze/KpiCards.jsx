import { AnimatedNumber } from '../AnimatedNumber'
import { Icon } from '../Icon'
import { Reveal } from '../Reveal'

const TONE_CLASSES = {
  paper: 'text-paper',
  accent: 'text-accent',
  danger: 'text-danger',
}

function KpiCard({ value, label, icon, tone = 'paper', delay }) {
  return (
    <Reveal delay={delay} className="border border-line bg-surface px-4 py-3 sm:border-0 sm:px-6 sm:py-4">
      <div className="flex items-center justify-between">
        <p className={`font-mono text-2xl font-semibold sm:text-3xl ${TONE_CLASSES[tone]}`}>
          <AnimatedNumber value={value} />
        </p>
        <Icon name={icon} className={`h-3.5 w-3.5 ${tone === 'paper' ? 'text-mist' : TONE_CLASSES[tone]}`} />
      </div>
      <p className="mt-1 font-mono text-[11px] tracking-widest text-mist">{label}</p>
    </Reveal>
  )
}

export function KpiCards({ vendorCount, qualifiedCount, disqualifiedCount, requirementCount }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-0 sm:divide-x sm:divide-line sm:border sm:border-line sm:overflow-hidden">
      <KpiCard value={vendorCount} label="VENDORS ANALYZED" icon="layers" delay={0} />
      <KpiCard value={qualifiedCount} label="QUALIFIED" icon="checkCircle" tone="accent" delay={0.05} />
      <KpiCard
        value={disqualifiedCount}
        label="DISQUALIFIED"
        icon="xCircle"
        tone={disqualifiedCount > 0 ? 'danger' : 'paper'}
        delay={0.1}
      />
      <KpiCard value={requirementCount} label="REQUIREMENTS" icon="clipboardList" delay={0.15} />
    </div>
  )
}
