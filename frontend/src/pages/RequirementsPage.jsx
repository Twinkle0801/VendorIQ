import { useEffect, useState } from 'react'
import { EmptyState } from '../components/EmptyState'
import { Reveal } from '../components/Reveal'
import { RequirementEditorRow } from '../components/RequirementEditorRow'
import { SectionHeading } from '../components/SectionHeading'
import { useAnalysis } from '../context/AnalysisContext'
import { api } from '../services/api'

const VALID_TYPES = ['numeric', 'textual']
const VALID_OPERATORS = ['lte', 'gte', 'eq', 'contains', 'exists']

function emptyRequirement() {
  return {
    _key: crypto.randomUUID(),
    requirement_type: 'numeric',
    field: '',
    operator: 'lte',
    value: '',
    weight: 3,
    mandatory: false,
  }
}

function fromApi(req) {
  return {
    _key: req.id,
    requirement_type: req.requirement_type,
    field: req.field,
    operator: req.operator ?? 'lte',
    value: String(req.value),
    weight: req.weight,
    mandatory: req.mandatory,
  }
}

/** Client-side sanity checks only -- the backend remains the source of
 * truth for what's actually valid. Purely to catch obvious mistakes
 * (empty field, out-of-range weight) before spending a round trip. */
function validateRow(row) {
  const problems = []
  if (!row.field.trim()) problems.push('Field is required.')
  if (!VALID_TYPES.includes(row.requirement_type)) problems.push('Invalid requirement type.')
  if (!VALID_OPERATORS.includes(row.operator)) problems.push('Operator is required.')
  if (row.value === '' || row.value == null) problems.push('Value is required.')
  if (!Number.isInteger(row.weight) || row.weight < 1 || row.weight > 5) {
    problems.push('Weight must be a whole number from 1 to 5.')
  }
  if (row.requirement_type === 'numeric' && row.value !== '' && Number.isNaN(Number(row.value))) {
    problems.push('Numeric requirements need a numeric value.')
  }
  return problems
}

/**
 * Full requirements management: add, edit, delete, then save the complete
 * set via the existing POST /requirements replace-all endpoint -- no new
 * backend surface. Saving invalidates any existing analysis on the
 * backend (it was scored against the old requirement set), so the shared
 * AnalysisContext is refetched afterward to pick that up immediately.
 */
export function RequirementsPage() {
  const { refetch: refetchAnalysis } = useAnalysis()
  const [status, setStatus] = useState('loading') // 'loading' | 'ready' | 'error'
  const [rows, setRows] = useState([])
  const [loadError, setLoadError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [saveSuccess, setSaveSuccess] = useState(false)

  useEffect(() => {
    api
      .listRequirements()
      .then((data) => {
        setRows(data.map(fromApi))
        setStatus('ready')
      })
      .catch((err) => {
        setLoadError(err.message)
        setStatus('error')
      })
  }, [])

  function updateRow(key, updated) {
    setSaveSuccess(false)
    setRows((prev) => prev.map((r) => (r._key === key ? { ...updated, _key: key } : r)))
  }

  function deleteRow(key) {
    setSaveSuccess(false)
    setRows((prev) => prev.filter((r) => r._key !== key))
  }

  function addRow() {
    setSaveSuccess(false)
    setRows((prev) => [...prev, emptyRequirement()])
  }

  const rowErrors = rows.map(validateRow)
  const hasErrors = rowErrors.some((errs) => errs.length > 0)

  async function handleSave() {
    if (hasErrors || saving) return
    setSaving(true)
    setSaveError(null)
    setSaveSuccess(false)
    try {
      const payload = rows.map((r) => ({
        requirement_type: r.requirement_type,
        field: r.field.trim(),
        operator: r.operator,
        value:
          r.requirement_type === 'numeric' && !Number.isNaN(Number(r.value)) ? Number(r.value) : r.value,
        weight: r.weight,
        mandatory: r.mandatory,
      }))
      const saved = await api.saveRequirements(payload)
      setRows(saved.map(fromApi))
      setSaveSuccess(true)
      // The backend invalidates any existing AnalysisResult when the
      // requirement set changes -- refresh the shared context so
      // Analyze/Decide immediately show "no analysis yet" instead of a
      // decision computed against requirements that no longer exist.
      await refetchAnalysis()
    } catch (err) {
      setSaveError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-16 sm:py-24">
      <SectionHeading
        index="—"
        label="REQUIREMENTS"
        title="PROCUREMENT REQUIREMENTS"
        description="Add, edit, or remove the requirements every vendor proposal is scored against. Saving replaces the full set and invalidates any existing analysis."
      />

      <div className="mt-12">
        {status === 'loading' && <p className="font-mono text-xs text-mist">LOADING…</p>}

        {status === 'error' && (
          <EmptyState title="REQUIREMENTS UNAVAILABLE" description={loadError ?? 'Could not reach the backend.'} />
        )}

        {status === 'ready' && (
          <Reveal>
            {rows.length === 0 ? (
              <p className="py-8 font-mono text-xs text-mist">NO REQUIREMENTS DEFINED. Add one below.</p>
            ) : (
              <div className="overflow-x-auto border border-line">
                <table className="w-full min-w-[820px] border-collapse text-left font-mono text-xs">
                  <thead>
                    <tr className="border-b border-line bg-surface text-[11px] tracking-widest text-mist">
                      <th className="px-2 py-3 font-normal">TYPE</th>
                      <th className="px-2 py-3 font-normal">FIELD</th>
                      <th className="px-2 py-3 font-normal">OPERATOR</th>
                      <th className="px-2 py-3 font-normal">VALUE</th>
                      <th className="px-2 py-3 font-normal">WEIGHT</th>
                      <th className="px-2 py-3 font-normal">MANDATORY</th>
                      <th className="px-2 py-3 font-normal" />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, i) => (
                      <RequirementEditorRow
                        key={row._key}
                        requirement={row}
                        invalid={rowErrors[i].length > 0}
                        onChange={(updated) => updateRow(row._key, updated)}
                        onDelete={() => deleteRow(row._key)}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <button
              type="button"
              onClick={addRow}
              className="mt-4 border border-line px-4 py-2 font-mono text-xs tracking-widest text-mist transition-colors hover:border-accent hover:text-accent"
            >
              + ADD REQUIREMENT
            </button>

            {hasErrors && (
              <ul className="mt-4 space-y-1 font-mono text-xs text-danger">
                {rows.flatMap((row, i) =>
                  rowErrors[i].map((msg, j) => (
                    <li key={`${row._key}-${j}`}>
                      Row {i + 1}: {msg}
                    </li>
                  )),
                )}
              </ul>
            )}

            {saveError && (
              <p className="mt-4 font-mono text-xs text-danger" role="alert">
                {saveError}
              </p>
            )}
            {saveSuccess && !saveError && (
              <p className="mt-4 font-mono text-xs text-accent">
                Saved. Any previous analysis has been invalidated -- run analysis again to reflect the new
                requirements.
              </p>
            )}

            <div className="mt-6 border-t border-line pt-6">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || hasErrors}
                className="border border-accent bg-accent px-5 py-2.5 font-mono text-xs tracking-widest text-accent-ink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {saving ? 'SAVING…' : 'SAVE CHANGES'}
              </button>
            </div>
          </Reveal>
        )}
      </div>
    </div>
  )
}
