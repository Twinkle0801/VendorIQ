export function MissingInformation({ vendors }) {
  const entries = vendors.flatMap((vendor) =>
    vendor.missing_fields.map((field) => ({ vendorName: vendor.vendor_name, field })),
  )

  if (entries.length === 0) {
    return <p className="py-8 font-mono text-xs text-mist">NO MISSING FIELDS</p>
  }

  return (
    <div className="divide-y divide-line border-t border-line">
      {entries.map((entry, index) => (
        <div key={index} className="flex items-center justify-between py-3">
          <div>
            <p className="font-mono text-xs tracking-widest text-paper">
              {entry.field.toUpperCase()}
            </p>
            <p className="text-xs text-mist">{entry.vendorName}</p>
          </div>
          <span className="font-mono text-xs text-danger">MISSING</span>
        </div>
      ))}
    </div>
  )
}
