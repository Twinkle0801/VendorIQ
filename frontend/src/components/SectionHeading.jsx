import { Reveal } from './Reveal'

/**
 * The recurring "01 / INGEST" + oversized headline + short supporting line
 * pattern used at the top of every screen.
 */
export function SectionHeading({ index, label, title, description }) {
  return (
    <Reveal>
      <p className="font-mono text-sm tracking-widest text-accent">
        {index} / {label}
      </p>
      <h1 className="mt-4 text-5xl font-semibold leading-[0.95] tracking-tight text-paper sm:text-6xl lg:text-7xl">
        {title}
      </h1>
      {description && <p className="mt-6 max-w-xl text-base text-mist sm:text-lg">{description}</p>}
    </Reveal>
  )
}
