import { motion, useReducedMotion } from 'motion/react'

/** Fades/slides children in once they enter the viewport. Respects
 * prefers-reduced-motion via motion's own reduced-motion detection. */
export function Reveal({ children, delay = 0, className, as = 'div' }) {
  const reduceMotion = useReducedMotion()
  const Component = motion[as]

  return (
    <Component
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.5, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </Component>
  )
}
