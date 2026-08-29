const TYPES = ['numeric', 'textual']
const OPERATORS = [
  { value: 'lte', label: '≤ (lte)' },
  { value: 'gte', label: '≥ (gte)' },
  { value: 'eq', label: '= (eq)' },
  { value: 'contains', label: 'contains' },
  { value: 'exists', label: 'must exist' },
]

const inputClasses =
  'w-full border border-line bg-transparent px-2 py-1.5 font-mono text-xs text-paper focus:border-accent focus:outline-none'

/** One editable row in the requirements table: type, field, operator,
 * value, weight, mandatory, plus delete. Fully controlled -- all edits
 * flow back up to RequirementsPage via onChange, which owns the array. */
export function RequirementEditorRow({ requirement, onChange, onDelete, invalid }) {
  function update(patch) {
    onChange({ ...requirement, ...patch })
  }

  return (
    <tr className={`border-b last:border-b-0 align-top ${invalid ? 'border-danger/50 bg-danger/5' : 'border-line'}`}>
      <td className="px-2 py-2">
        <select
          value={requirement.requirement_type}
          onChange={(e) => update({ requirement_type: e.target.value })}
          className={inputClasses}
        >
          {TYPES.map((t) => (
            <option key={t} value={t}>
              {t.toUpperCase()}
            </option>
          ))}
        </select>
      </td>
      <td className="px-2 py-2">
        <input
          type="text"
          value={requirement.field}
          onChange={(e) => update({ field: e.target.value })}
          placeholder="pricing.total_price"
          className={inputClasses}
        />
      </td>
      <td className="px-2 py-2">
        <select
          value={requirement.operator}
          onChange={(e) => update({ operator: e.target.value })}
          className={inputClasses}
        >
          {OPERATORS.map((op) => (
            <option key={op.value} value={op.value}>
              {op.label}
            </option>
          ))}
        </select>
      </td>
      <td className="px-2 py-2">
        <input
          type="text"
          value={requirement.value}
          onChange={(e) => update({ value: e.target.value })}
          placeholder="1000000"
          className={inputClasses}
        />
      </td>
      <td className="px-2 py-2">
        <input
          type="number"
          min={1}
          max={5}
          value={requirement.weight}
          onChange={(e) => update({ weight: Number(e.target.value) })}
          className={`${inputClasses} w-16`}
        />
      </td>
      <td className="px-2 py-2">
        <label className="flex items-center gap-1.5 font-mono text-[11px] tracking-widest text-mist">
          <input
            type="checkbox"
            checked={requirement.mandatory}
            onChange={(e) => update({ mandatory: e.target.checked })}
          />
          MANDATORY
        </label>
      </td>
      <td className="px-2 py-2 text-right">
        <button
          type="button"
          onClick={onDelete}
          className="font-mono text-xs tracking-widest text-mist transition-colors hover:text-danger"
        >
          DELETE
        </button>
      </td>
    </tr>
  )
}
