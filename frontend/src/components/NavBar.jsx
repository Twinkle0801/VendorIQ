import { NavLink } from 'react-router-dom'

const links = [
  { to: '/', number: '01', label: 'INGEST' },
  { to: '/analyze', number: '02', label: 'ANALYZE' },
  { to: '/decide', number: '03', label: 'DECIDE' },
  { to: '/ask', number: '04', label: 'ASK AI' },
  { to: '/requirements', number: '—', label: 'REQUIREMENTS' },
  { to: '/history', number: '—', label: 'HISTORY' },
]

const linkClasses = ({ isActive }) =>
  `shrink-0 border-b-2 px-1 py-1 font-mono text-xs tracking-widest transition-colors ${
    isActive
      ? 'border-accent text-paper'
      : 'border-transparent text-mist hover:border-line hover:text-paper'
  }`

export function NavBar() {
  return (
    <header className="border-b border-line bg-ink/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
        <NavLink to="/" className="text-sm font-semibold tracking-widest text-paper">
          VENDORIQ
        </NavLink>
        <nav
          aria-label="Primary"
          className="flex gap-6 overflow-x-auto whitespace-nowrap sm:gap-8"
        >
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.to === '/'} className={linkClasses}>
              {link.number} {link.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  )
}
