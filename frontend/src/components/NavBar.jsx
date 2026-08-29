import { NavLink } from 'react-router-dom'

const links = [
  { to: '/', label: 'Upload & Requirements' },
  { to: '/dashboard', label: 'Analysis Dashboard' },
  { to: '/chat', label: 'Ask Procurement AI' },
]

const linkClasses = ({ isActive }) =>
  `px-3 py-2 rounded-md text-sm font-medium transition-colors ${
    isActive ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
  }`

export function NavBar() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
        <span className="text-lg font-semibold text-slate-900">VendorIQ</span>
        <nav className="flex gap-1">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.to === '/'} className={linkClasses}>
              {link.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  )
}
