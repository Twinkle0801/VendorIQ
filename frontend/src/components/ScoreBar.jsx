import { motion, useReducedMotion } from 'motion/react'
import { formatScore } from '../utils/format'

/** A single labeled score row with a bar that fills to the real score once
 * it enters the viewport. */
export function ScoreBar({ label, score, delay = 0 }) {
  const reduceMotion = useReducedMotion()

  return (
    <div className="py-4">
      <div className="mb-2 flex items-baseline justify-between font-mono text-xs tracking-widest text-mist">
        <span>{label}</span>
        <span className="text-paper">{formatScore(score)}</span>
      </div>
      <div className="h-[3px] w-full bg-line">
        <motion.div
          className="h-[3px] bg-accent"
          initial={reduceMotion ? false : { width: 0 }}
          whileInView={{ width: `${Math.min(Math.max(score, 0), 100)}%` }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 0.9, delay, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
    </div>
  )
}
