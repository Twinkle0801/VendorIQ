function ListBlock({ label, items }) {
  if (items.length === 0) return null
  return (
    <div>
      <p className="font-mono text-xs tracking-widest text-mist">{label}</p>
      <ul className="mt-3 space-y-2">
        {items.map((item, index) => (
          <li key={index} className="text-sm text-paper">
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function WhyThisVendor({ decisionSummary }) {
  const { requirements_satisfied, main_strengths, main_risks, missing_information, recommended_next_action } =
    decisionSummary

  return (
    <div className="border-t border-line py-10">
      <p className="font-mono text-xs tracking-widest text-accent">WHY THIS VENDOR?</p>

      <p className="mt-4 font-mono text-sm text-paper">{requirements_satisfied}</p>

      <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-3">
        <ListBlock label="MAIN STRENGTHS" items={main_strengths} />
        <ListBlock label="MAIN RISKS" items={main_risks} />
        <ListBlock label="MISSING INFORMATION" items={missing_information} />
      </div>

      <div className="mt-10">
        <p className="font-mono text-xs tracking-widest text-mist">RECOMMENDED NEXT ACTION</p>
        <p className="mt-3 text-lg text-paper">{recommended_next_action}</p>
      </div>
    </div>
  )
}
