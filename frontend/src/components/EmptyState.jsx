export function EmptyState({ title, description, action }) {
  return (
    <div className="border-t border-line py-16">
      <p className="font-mono text-xs tracking-widest text-paper">{title}</p>
      {description && <p className="mt-3 max-w-md text-sm text-mist">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
