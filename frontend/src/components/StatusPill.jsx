const TONE_CLASSES = {
  accent: 'text-accent border-accent/40',
  danger: 'text-danger border-danger/40',
  warning: 'text-warning border-warning/40',
  mist: 'text-mist border-line',
}

export function StatusPill({ tone = 'mist', children }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] tracking-widest ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  )
}
