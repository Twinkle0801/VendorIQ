import { Reveal } from '../Reveal'
import { MATCH_QUALITY_META } from '../../utils/analyze'

const SEGMENT_COLOR = {
  accent: 'var(--color-accent)',
  warning: 'var(--color-warning)',
  danger: 'var(--color-danger)',
  mist: 'var(--color-mist)',
}

const RADIUS = 40
const CIRCUMFERENCE = 2 * Math.PI * RADIUS
const ORDER = ['yes', 'partial', 'no', 'unknown']

/** Donut summarizing every requirement check across every vendor into
 * pass/partial/fail/unknown -- a real aggregate of already-computed
 * match_quality values, kept secondary in size/placement to the vendor
 * ranking chart per the page's information hierarchy. */
export function ComplianceDonut({ counts }) {
  const { total } = counts
  let cursor = 0

  return (
    <Reveal className="flex h-full flex-col items-center justify-center border border-line bg-surface p-6">
      <svg viewBox="0 0 100 100" className="h-32 w-32 shrink-0 -rotate-90">
        <circle cx="50" cy="50" r={RADIUS} fill="none" stroke="var(--color-line)" strokeWidth="13" />
        {total > 0 &&
          ORDER.filter((key) => counts[key] > 0).map((key) => {
            const fraction = counts[key] / total
            const dash = fraction * CIRCUMFERENCE
            const offset = cursor
            cursor += dash
            return (
              <circle
                key={key}
                cx="50"
                cy="50"
                r={RADIUS}
                fill="none"
                stroke={SEGMENT_COLOR[MATCH_QUALITY_META[key].tone]}
                strokeWidth="13"
                strokeDasharray={`${dash} ${CIRCUMFERENCE - dash}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              />
            )
          })}
        <text
          x="50"
          y="46"
          textAnchor="middle"
          dominantBaseline="central"
          className="rotate-90 fill-paper font-mono text-[24px] font-semibold"
          style={{ transformOrigin: '50px 50px' }}
        >
          {total}
        </text>
        <text
          x="50"
          y="60"
          textAnchor="middle"
          dominantBaseline="central"
          className="rotate-90 fill-mist font-mono text-[7px] tracking-widest"
          style={{ transformOrigin: '50px 50px' }}
        >
          CHECKS
        </text>
      </svg>

      <ul className="mt-5 w-full max-w-40 space-y-1.5">
        {ORDER.map((key) => {
          const meta = MATCH_QUALITY_META[key]
          const pct = total > 0 ? Math.round((counts[key] / total) * 100) : 0
          return (
            <li key={key} className="flex items-center justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 text-mist">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ background: SEGMENT_COLOR[meta.tone] }}
                />
                {meta.label}
              </span>
              <span className="font-mono text-xs text-paper">
                {counts[key]} · {pct}%
              </span>
            </li>
          )
        })}
      </ul>
    </Reveal>
  )
}
