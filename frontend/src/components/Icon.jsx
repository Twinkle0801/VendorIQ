/**
 * A handful of hand-authored inline-SVG icons, used sparingly for semantic
 * emphasis (qualified/disqualified/risk/etc.) -- no icon library dependency.
 * Stroke-based, sized via font-size (1em square), tinted via currentColor.
 */
const PATHS = {
  checkCircle: (
    <>
      <circle cx="10" cy="10" r="7.25" />
      <path d="M6.75 10.25l2.25 2.25 4.25-4.75" />
    </>
  ),
  xCircle: (
    <>
      <circle cx="10" cy="10" r="7.25" />
      <path d="M7.5 7.5l5 5M12.5 7.5l-5 5" />
    </>
  ),
  alertTriangle: (
    <>
      <path d="M10 3.5l7.79 13.5H2.21L10 3.5z" strokeLinejoin="round" />
      <path d="M10 8.25v3.75" />
      <circle cx="10" cy="14.5" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  arrowRight: <path d="M4 10h12M11.5 5.5L16 10l-4.5 4.5" />,
  clipboardList: (
    <>
      <rect x="5" y="4" width="10" height="14" rx="1.5" />
      <path d="M8 3.5h4v2H8v-2z" />
      <path d="M7.5 9.5h5M7.5 12.5h5M7.5 15.5h3" />
    </>
  ),
  layers: (
    <>
      <rect x="4.5" y="4.5" width="9" height="9" rx="1.25" />
      <path d="M8 11.5l7-3v6.5l-7 3-7-3v-6.5z" strokeLinejoin="round" />
    </>
  ),
  star: (
    <path
      d="M10 3l2.09 4.26 4.7.68-3.4 3.32.8 4.68L10 13.7l-4.19 2.24.8-4.68-3.4-3.32 4.7-.68L10 3z"
      strokeLinejoin="round"
    />
  ),
  info: (
    <>
      <circle cx="10" cy="10" r="7.25" />
      <path d="M10 9.25v4.25" />
      <circle cx="10" cy="6.75" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
}

export function Icon({ name, className = 'h-4 w-4' }) {
  const content = PATHS[name]
  if (!content) return null
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
    >
      {content}
    </svg>
  )
}
