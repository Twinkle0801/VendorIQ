import { useEffect, useState } from 'react'
import { EmptyState } from '../components/EmptyState'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { StatusPill } from '../components/StatusPill'
import { api } from '../services/api'
import { MATCH_QUALITY_META, shortFieldLabel } from '../utils/analyze'
import { formatScore } from '../utils/format'

/** Every timestamp here is a UTC instant, but the shape of the string
 * differs by source: `generated_at` (from a full run snapshot) keeps the
 * "Z" suffix it was first serialized with, while `created_at`/
 * `superseded_at` (from the lightweight history-list row) round-trip
 * through SQLite as a naive datetime and lose it -- `new Date()` parses a
 * suffix-less string as local time instead of UTC, which is what produced
 * two different times for the same run. Normalizing to always carry a UTC
 * marker before parsing makes both render identically. */
function formatTimestamp(iso) {
  const hasOffset = /Z$|[+-]\d{2}:?\d{2}$/.test(iso)
  return new Date(hasOffset ? iso : `${iso}Z`).toLocaleString()
}

/** Vendors keyed by vendor_id, for matching the same vendor across two
 * runs -- vendor_id is stable across runs (unlike requirement_id, which
 * is reassigned on every Requirements save). */
function vendorsById(snapshot) {
  const map = new Map()
  for (const vendor of snapshot.vendors) map.set(vendor.vendor_id, vendor)
  return map
}

/** Per-vendor score deltas, and which vendors only exist in one of the two
 * runs (deleted between runs, or added since). Only ever reads real data
 * already present in both snapshots -- nothing is estimated or invented. */
function diffVendors(older, newer) {
  const olderById = vendorsById(older)
  const newerById = vendorsById(newer)
  const allIds = new Set([...olderById.keys(), ...newerById.keys()])

  const inBoth = []
  const removedSinceOlder = []
  const addedSinceOlder = []

  for (const id of allIds) {
    const before = olderById.get(id)
    const after = newerById.get(id)
    if (before && after) {
      inBoth.push({
        vendorId: id,
        vendorName: after.vendor_name,
        scoreBefore: before.score_breakdown.overall_score,
        scoreAfter: after.score_breakdown.overall_score,
        delta: after.score_breakdown.overall_score - before.score_breakdown.overall_score,
      })
    } else if (before && !after) {
      removedSinceOlder.push(before)
    } else if (!before && after) {
      addedSinceOlder.push(after)
    }
  }

  return { inBoth, removedSinceOlder, addedSinceOlder }
}

/** Requirement-match changes for vendors present in both runs, matched by
 * `field` -- requirement_id is not a stable join key (POST /requirements
 * reassigns fresh ids on every save, even for an edit of one field), but
 * field is the closest available signal for "the same requirement." Only
 * the match outcome is comparable; target value/operator/weight at the
 * time of each run were never persisted, so they cannot be shown here. */
function diffRequirementMatches(before, after) {
  const beforeByField = new Map(before.requirement_results.map((r) => [r.field, r]))
  const afterByField = new Map(after.requirement_results.map((r) => [r.field, r]))
  const allFields = new Set([...beforeByField.keys(), ...afterByField.keys()])

  const changes = []
  for (const field of allFields) {
    const b = beforeByField.get(field)
    const a = afterByField.get(field)
    if (b && a && b.match_quality !== a.match_quality) {
      changes.push({ field, before: b.match_quality, after: a.match_quality })
    }
  }
  return changes
}

function RunRow({ entry, selected, disabled, onToggle }) {
  return (
    <tr className={`border-b border-line last:border-b-0 ${selected ? 'bg-surface' : ''}`}>
      <td className="px-3 py-3">
        <input
          type="checkbox"
          checked={selected}
          disabled={disabled}
          onChange={() => onToggle(entry.id)}
          aria-label={`Select run from ${formatTimestamp(entry.created_at)}`}
        />
      </td>
      <td className="px-3 py-3 font-mono text-xs text-paper">{formatTimestamp(entry.created_at)}</td>
      <td className="px-3 py-3">
        <StatusPill tone={entry.is_current ? 'accent' : 'mist'}>
          {entry.is_current ? 'CURRENT' : 'SUPERSEDED'}
        </StatusPill>
      </td>
      <td className="px-3 py-3 text-sm text-paper">{entry.recommended_vendor_name ?? 'NONE'}</td>
      <td className="px-3 py-3 font-mono text-sm text-paper">
        {entry.overall_score != null ? formatScore(entry.overall_score) : '—'}
      </td>
      <td className="px-3 py-3 font-mono text-xs text-mist">{entry.vendor_count}</td>
    </tr>
  )
}

export function HistoryPage() {
  const [status, setStatus] = useState('loading') // 'loading' | 'ready' | 'error'
  const [entries, setEntries] = useState([])
  const [error, setError] = useState(null)

  const [selectedIds, setSelectedIds] = useState([])
  const [comparing, setComparing] = useState(false)
  const [compareError, setCompareError] = useState(null)
  const [comparison, setComparison] = useState(null) // { older, newer } full DashboardResult snapshots

  useEffect(() => {
    api
      .getAnalysisHistory()
      .then((data) => {
        setEntries(data)
        setStatus('ready')
      })
      .catch((err) => {
        setError(err.message)
        setStatus('error')
      })
  }, [])

  function toggleSelection(id) {
    setComparison(null)
    setCompareError(null)
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((existing) => existing !== id)
      if (prev.length >= 2) return prev
      return [...prev, id]
    })
  }

  async function handleCompare() {
    if (selectedIds.length !== 2 || comparing) return
    setComparing(true)
    setCompareError(null)
    try {
      // Full snapshots are only fetched here, on demand -- the history
      // list itself is built entirely from the lightweight summary
      // endpoint, never from fetching every run's full detail up front.
      const [a, b] = await Promise.all(selectedIds.map((id) => api.getAnalysisHistoryDetail(id)))
      const [older, newer] =
        new Date(a.generated_at) <= new Date(b.generated_at) ? [a, b] : [b, a]
      setComparison({ older, newer })
    } catch (err) {
      setCompareError(err.message)
    } finally {
      setComparing(false)
    }
  }

  const vendorDiff = comparison ? diffVendors(comparison.older, comparison.newer) : null
  const recommendationChanged =
    comparison &&
    comparison.older.decision_summary.recommended_vendor_id !==
      comparison.newer.decision_summary.recommended_vendor_id

  return (
    <div className="mx-auto max-w-6xl px-6 py-16 sm:py-24">
      <SectionHeading
        index="—"
        label="HISTORY"
        title="ANALYSIS HISTORY"
        description="Every past analysis run stays available here, even after requirements change or a vendor is removed. Select any two runs to compare."
      />

      <div className="mt-12">
        {status === 'loading' && <p className="font-mono text-xs text-mist">LOADING…</p>}

        {status === 'error' && (
          <EmptyState title="HISTORY UNAVAILABLE" description={error ?? 'Could not reach the backend.'} />
        )}

        {status === 'ready' && entries.length === 0 && (
          <EmptyState
            title="NO ANALYSIS RUNS YET"
            description="Run an analysis from the Analyze page to start building history."
          />
        )}

        {status === 'ready' && entries.length > 0 && (
          <Reveal>
            <div className="overflow-x-auto border border-line">
              <table className="w-full min-w-[720px] border-collapse text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-line bg-surface text-[11px] tracking-widest text-mist">
                    <th className="px-3 py-3 font-normal">SELECT</th>
                    <th className="px-3 py-3 font-normal">RUN TIMESTAMP</th>
                    <th className="px-3 py-3 font-normal">STATUS</th>
                    <th className="px-3 py-3 font-normal">RECOMMENDED VENDOR</th>
                    <th className="px-3 py-3 font-normal">SCORE</th>
                    <th className="px-3 py-3 font-normal">VENDORS</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <RunRow
                      key={entry.id}
                      entry={entry}
                      selected={selectedIds.includes(entry.id)}
                      disabled={selectedIds.length >= 2 && !selectedIds.includes(entry.id)}
                      onToggle={toggleSelection}
                    />
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleCompare}
                disabled={selectedIds.length !== 2 || comparing}
                className="border border-accent bg-accent px-5 py-2.5 font-mono text-xs tracking-widest text-accent-ink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {comparing ? 'COMPARING…' : 'COMPARE SELECTED RUNS'}
              </button>
              <p className="font-mono text-xs text-mist">{selectedIds.length} / 2 runs selected</p>
            </div>

            {compareError && (
              <p className="mt-4 font-mono text-xs text-danger" role="alert">
                {compareError}
              </p>
            )}

            {comparison && (
              <div className="mt-10 space-y-8 border-t border-line pt-8">
                <div>
                  <p className="font-mono text-[11px] tracking-widest text-mist">RUNS COMPARED</p>
                  <p className="mt-2 text-sm text-paper">
                    {formatTimestamp(comparison.older.generated_at)} → {formatTimestamp(comparison.newer.generated_at)}
                  </p>
                </div>

                <div>
                  <p className="font-mono text-[11px] tracking-widest text-mist">RECOMMENDATION CHANGE</p>
                  <p className="mt-2 text-sm text-paper">
                    {recommendationChanged ? (
                      <>
                        <span className="text-mist">
                          {comparison.older.decision_summary.recommended_vendor_name ?? 'None'}
                        </span>
                        {' → '}
                        <span className="text-accent">
                          {comparison.newer.decision_summary.recommended_vendor_name ?? 'None'}
                        </span>
                      </>
                    ) : (
                      <span className="text-mist">
                        Unchanged — {comparison.newer.decision_summary.recommended_vendor_name ?? 'no vendor recommended'}
                      </span>
                    )}
                  </p>
                </div>

                <div>
                  <p className="font-mono text-[11px] tracking-widest text-mist">PER-VENDOR SCORE CHANGE</p>
                  <div className="mt-3 overflow-x-auto border border-line">
                    <table className="w-full min-w-[560px] border-collapse text-left font-mono text-xs">
                      <thead>
                        <tr className="border-b border-line bg-surface text-[11px] tracking-widest text-mist">
                          <th className="px-3 py-2 font-normal">VENDOR</th>
                          <th className="px-3 py-2 font-normal">BEFORE</th>
                          <th className="px-3 py-2 font-normal">AFTER</th>
                          <th className="px-3 py-2 font-normal">DELTA</th>
                        </tr>
                      </thead>
                      <tbody>
                        {vendorDiff.inBoth.map((v) => (
                          <tr key={v.vendorId} className="border-b border-line last:border-b-0">
                            <td className="px-3 py-2 text-paper">{v.vendorName}</td>
                            <td className="px-3 py-2 text-mist">{formatScore(v.scoreBefore)}</td>
                            <td className="px-3 py-2 text-paper">{formatScore(v.scoreAfter)}</td>
                            <td
                              className={`px-3 py-2 ${
                                v.delta > 0 ? 'text-accent' : v.delta < 0 ? 'text-danger' : 'text-mist'
                              }`}
                            >
                              {v.delta > 0 ? '+' : ''}
                              {formatScore(v.delta)}
                            </td>
                          </tr>
                        ))}
                        {vendorDiff.inBoth.length === 0 && (
                          <tr>
                            <td colSpan={4} className="px-3 py-4 text-mist">
                              No vendor is present in both runs.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  {(vendorDiff.removedSinceOlder.length > 0 || vendorDiff.addedSinceOlder.length > 0) && (
                    <div className="mt-3 space-y-1 font-mono text-xs text-mist">
                      {vendorDiff.removedSinceOlder.length > 0 && (
                        <p>
                          Removed since the earlier run:{' '}
                          {vendorDiff.removedSinceOlder.map((v) => v.vendor_name).join(', ')}
                        </p>
                      )}
                      {vendorDiff.addedSinceOlder.length > 0 && (
                        <p>
                          Added since the earlier run: {vendorDiff.addedSinceOlder.map((v) => v.vendor_name).join(', ')}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <p className="font-mono text-[11px] tracking-widest text-mist">REQUIREMENT-MATCH CHANGES</p>
                  <div className="mt-3 space-y-4">
                    {vendorDiff.inBoth.map(({ vendorId, vendorName }) => {
                      const before = vendorsById(comparison.older).get(vendorId)
                      const after = vendorsById(comparison.newer).get(vendorId)
                      const changes = diffRequirementMatches(before, after)
                      if (changes.length === 0) return null
                      return (
                        <div key={vendorId}>
                          <p className="font-mono text-xs text-paper">{vendorName}</p>
                          <ul className="mt-2 space-y-1">
                            {changes.map((c) => (
                              <li key={c.field} className="flex items-center gap-2 text-xs">
                                <span className="text-mist">{shortFieldLabel(c.field)}</span>
                                <span className={MATCH_QUALITY_META[c.before]?.tone === 'danger' ? 'text-danger' : 'text-mist'}>
                                  {MATCH_QUALITY_META[c.before]?.symbol} {MATCH_QUALITY_META[c.before]?.label}
                                </span>
                                <span className="text-mist">→</span>
                                <span className={MATCH_QUALITY_META[c.after]?.tone === 'danger' ? 'text-danger' : 'text-accent'}>
                                  {MATCH_QUALITY_META[c.after]?.symbol} {MATCH_QUALITY_META[c.after]?.label}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )
                    })}
                    {vendorDiff.inBoth.every(
                      ({ vendorId }) =>
                        diffRequirementMatches(
                          vendorsById(comparison.older).get(vendorId),
                          vendorsById(comparison.newer).get(vendorId),
                        ).length === 0,
                    ) && <p className="font-mono text-xs text-mist">No requirement-match outcome changed for vendors present in both runs.</p>}
                  </div>
                  <p className="mt-4 max-w-2xl text-xs text-mist">
                    This only shows which requirement fields changed outcome (met / partial / not met / missing).
                    The target value, operator, and weight each requirement had at the time of each run were not
                    recorded when these runs were saved, so they cannot be shown or reconstructed here.
                  </p>
                </div>
              </div>
            )}
          </Reveal>
        )}
      </div>
    </div>
  )
}
