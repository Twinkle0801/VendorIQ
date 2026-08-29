const DEFAULT_ITEMS = [
  'VENDORIQ',
  'PROCUREMENT INTELLIGENCE',
  'AI DECISION AGENT',
  'REQUIREMENT MATCHING',
  'RISK DETECTION',
]

export function Marquee({ items = DEFAULT_ITEMS }) {
  const track = [...items, ...items]

  return (
    <div
      className="overflow-hidden border-y border-line py-3"
      role="presentation"
      aria-hidden="true"
    >
      <div className="flex w-max animate-marquee gap-8 whitespace-nowrap font-mono text-xs tracking-widest text-mist">
        {track.map((item, index) => (
          <span key={index} className="flex items-center gap-8">
            {item}
            <span className="text-accent">✦</span>
          </span>
        ))}
      </div>
    </div>
  )
}
