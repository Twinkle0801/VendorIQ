import { useState } from 'react'
import { Drawer } from '../Drawer'
import { Icon } from '../Icon'
import { MissingInformation } from '../MissingInformation'
import { shortFieldLabel } from '../../utils/analyze'

/** Compact category breakdown ("3 vendors have incomplete proposal data",
 * then a count per field category) -- the full field/vendor list only
 * appears in a drawer on demand (reuses the existing MissingInformation
 * component there, unchanged). Categories are derived from the real
 * missing_fields strings already returned by the API, never invented. */
export function MissingInfoSummary({ vendors }) {
  const [open, setOpen] = useState(false)

  const entries = vendors.flatMap((vendor) =>
    vendor.missing_fields.map((field) => ({ vendorName: vendor.vendor_name, field })),
  )

  if (entries.length === 0) {
    return <p className="py-8 font-mono text-xs text-mist">NO MISSING FIELDS</p>
  }

  const vendorsWithMissing = vendors.filter((v) => v.missing_fields.length > 0).length

  const counts = new Map()
  for (const entry of entries) {
    const label = shortFieldLabel(entry.field)
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  const categories = [...counts.entries()].sort((a, b) => b[1] - a[1])

  return (
    <div className="border border-line bg-surface p-5">
      <p className="text-sm text-paper">
        {vendorsWithMissing} vendor{vendorsWithMissing === 1 ? '' : 's'} have incomplete proposal data
      </p>

      <ul className="mt-4 divide-y divide-line">
        {categories.map(([label, count]) => (
          <li key={label} className="flex items-center justify-between py-2 text-sm">
            <span className="text-paper">{label}</span>
            <span className="font-mono text-xs text-mist">
              {count} missing
            </span>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-4 inline-flex items-center gap-1 font-mono text-xs tracking-widest text-mist transition-colors hover:text-paper"
      >
        VIEW ALL
        <Icon name="arrowRight" className="h-3 w-3" />
      </button>

      <Drawer open={open} onClose={() => setOpen(false)} eyebrow="MISSING INFORMATION" title={`${entries.length} items`}>
        <MissingInformation vendors={vendors} />
      </Drawer>
    </div>
  )
}
