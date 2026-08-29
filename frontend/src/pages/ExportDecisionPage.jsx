import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState } from '../components/EmptyState'
import { useAnalysis } from '../context/AnalysisContext'
import { api } from '../services/api'
import { formatCurrency } from '../utils/format'
import { findResultByField, requiredValueText, shortFieldLabel } from '../utils/analyze'

/** A4/Letter-safe page setup, and the print/screen split -- only this
 * page's content is meant to be printed, so the app chrome (nav, marquee,
 * dev status) is hidden globally in @media print via App.jsx, and this
 * page renders a light, paper-like sheet even on screen so the preview
 * matches the printed output. */
const PRINT_STYLES = `
  @page { size: A4; margin: 16mm; }
  @media print {
    body { background: #ffffff; }
  }
`

function Fact({ label, value }) {
  return (
    <div>
      <p className="font-mono text-[10px] tracking-widest text-neutral-500">{label}</p>
      <p className="mt-1 text-base font-medium text-neutral-900">{value ?? 'NOT PROVIDED'}</p>
    </div>
  )
}

/**
 * Print-friendly, single-page report of the current /analyze decision --
 * built entirely from AnalysisContext's already-fetched data (shared with
 * Analyze/Decide, so opening this page never re-fetches or recomputes
 * anything) plus a read-only GET /requirements call for requirement
 * labels. "PRINT / SAVE AS PDF" just calls window.print(); there is no
 * server-side PDF generation.
 */
export function ExportDecisionPage() {
  const { status, data } = useAnalysis()
  const [requirements, setRequirements] = useState([])

  useEffect(() => {
    api.listRequirements().then(setRequirements).catch(() => {})
  }, [])

  if (status !== 'ready' || !data) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16 sm:py-24">
        <EmptyState
          title="NO ANALYSIS TO EXPORT"
          description="Run an analysis first, then export the decision from the Decide page."
          action={
            <Link
              to="/decide"
              className="inline-block border border-line px-5 py-2.5 font-mono text-xs tracking-widest text-mist transition-colors hover:border-accent hover:text-accent"
            >
              BACK TO DECIDE
            </Link>
          }
        />
      </div>
    )
  }

  const { decision_summary: summary, generated_at } = data
  const recommendedVendor = data.vendors.find((v) => v.vendor_id === summary.recommended_vendor_id)
  const otherVendors = data.ranking
    .filter((id) => id !== summary.recommended_vendor_id)
    .map((id) => data.vendors.find((v) => v.vendor_id === id))
    .filter(Boolean)

  const price = recommendedVendor ? findResultByField(recommendedVendor, 'pricing.total_price') : null
  const timeline = recommendedVendor ? findResultByField(recommendedVendor, 'implementation.timeline_weeks') : null
  const sla = recommendedVendor ? findResultByField(recommendedVendor, 'support.sla_uptime_percent') : null
  const warranty = recommendedVendor ? findResultByField(recommendedVendor, 'support.warranty_months') : null

  return (
    <div className="bg-neutral-100 print:bg-white">
      <style>{PRINT_STYLES}</style>

      <div className="print:hidden mx-auto max-w-3xl px-6 pt-10">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-6">
          <Link to="/decide" className="font-mono text-xs tracking-widest text-mist hover:text-paper">
            ← BACK TO DECIDE
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="border border-accent bg-accent px-5 py-2.5 font-mono text-xs tracking-widest text-accent-ink transition-opacity hover:opacity-90"
          >
            PRINT / SAVE AS PDF
          </button>
        </div>
      </div>

      <div className="mx-auto max-w-3xl bg-white px-10 py-12 text-neutral-900 print:max-w-none print:px-0 print:py-0 print:shadow-none my-8 shadow-lg print:my-0">
        <header className="border-b-2 border-neutral-900 pb-4">
          <p className="font-mono text-[11px] tracking-widest text-neutral-500">VENDORIQ · PROCUREMENT DECISION REPORT</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">
            {recommendedVendor ? recommendedVendor.vendor_name : 'No vendor recommended'}
          </h1>
          <p className="mt-1 text-xs text-neutral-500">
            Generated {new Date(generated_at).toLocaleString()} · {data.vendors.length} vendor
            {data.vendors.length === 1 ? '' : 's'} analyzed against {requirements.length} requirement
            {requirements.length === 1 ? '' : 's'}
          </p>
        </header>

        {recommendedVendor ? (
          <>
            <section className="mt-8 flex flex-wrap items-baseline gap-6 border-b border-neutral-200 pb-6">
              <div>
                <p className="font-mono text-[10px] tracking-widest text-neutral-500">OVERALL SCORE</p>
                <p className="mt-1 font-mono text-4xl font-semibold text-neutral-900">
                  {recommendedVendor.score_breakdown.overall_score.toFixed(1)}
                  <span className="text-lg text-neutral-400"> / 100</span>
                </p>
              </div>
              <div className="grid flex-1 grid-cols-2 gap-4 sm:grid-cols-4">
                <Fact label="COST" value={price?.vendor_value != null ? formatCurrency(Number(price.vendor_value)) : null} />
                <Fact label="TIMELINE" value={timeline?.vendor_value != null ? `${timeline.vendor_value} weeks` : null} />
                <Fact label="SLA" value={sla?.vendor_value != null ? `${sla.vendor_value}% uptime` : null} />
                <Fact label="WARRANTY" value={warranty?.vendor_value != null ? `${warranty.vendor_value} months` : null} />
              </div>
            </section>

            <section className="mt-8 border-b border-neutral-200 pb-6">
              <p className="font-mono text-[11px] tracking-widest text-neutral-500">SCORE BREAKDOWN</p>
              <table className="mt-3 w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-neutral-300 text-[11px] tracking-widest text-neutral-500">
                    <th className="py-2 pr-4 font-normal">CATEGORY</th>
                    <th className="py-2 pr-4 font-normal">WEIGHT</th>
                    <th className="py-2 font-normal">SCORE</th>
                  </tr>
                </thead>
                <tbody>
                  {recommendedVendor.score_breakdown.categories.map((cat) => (
                    <tr key={cat.category} className="border-b border-neutral-100 last:border-b-0">
                      <td className="py-2 pr-4">{cat.category.replace(/_/g, ' ').toUpperCase()}</td>
                      <td className="py-2 pr-4 text-neutral-500">{Math.round(cat.weight * 100)}%</td>
                      <td className="py-2 font-medium">{cat.score.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="mt-8 border-b border-neutral-200 pb-6">
              <p className="font-mono text-[11px] tracking-widest text-neutral-500">REQUIREMENT COMPLIANCE</p>
              <table className="mt-3 w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-neutral-300 text-[11px] tracking-widest text-neutral-500">
                    <th className="py-2 pr-4 font-normal">REQUIREMENT</th>
                    <th className="py-2 pr-4 font-normal">TARGET</th>
                    <th className="py-2 pr-4 font-normal">VENDOR VALUE</th>
                    <th className="py-2 font-normal">RESULT</th>
                  </tr>
                </thead>
                <tbody>
                  {recommendedVendor.requirement_results.map((r) => {
                    const req = requirements.find((req) => req.id === r.requirement_id)
                    return (
                      <tr key={r.requirement_id} className="border-b border-neutral-100 last:border-b-0">
                        <td className="py-2 pr-4">
                          {shortFieldLabel(r.field)}
                          {r.mandatory && <span className="ml-1 text-neutral-400">(mandatory)</span>}
                        </td>
                        <td className="py-2 pr-4 text-neutral-500">{req ? requiredValueText(req) : '—'}</td>
                        <td className="py-2 pr-4">
                          {r.vendor_value ?? (r.match_quality === 'unknown' ? 'NOT PROVIDED' : r.matched ? 'YES' : 'NO')}
                        </td>
                        <td className="py-2 font-medium">
                          {r.match_quality === 'yes' ? 'MET' : r.match_quality === 'partial' ? 'PARTIAL' : r.match_quality === 'no' ? 'NOT MET' : 'MISSING'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </section>

            <section className="mt-8 border-b border-neutral-200 pb-6">
              <p className="font-mono text-[11px] tracking-widest text-neutral-500">WHY THIS VENDOR</p>
              <p className="mt-2 text-sm leading-relaxed text-neutral-800">{summary.requirements_satisfied}</p>
            </section>

            <section className="mt-8 grid grid-cols-1 gap-8 border-b border-neutral-200 pb-6 sm:grid-cols-3">
              <div>
                <p className="font-mono text-[11px] tracking-widest text-neutral-500">STRONGEST ADVANTAGES</p>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-neutral-800">
                  {summary.main_strengths.length > 0
                    ? summary.main_strengths.map((s, i) => <li key={i}>{s}</li>)
                    : <li className="list-none pl-0 text-neutral-400">None recorded</li>}
                </ul>
              </div>
              <div>
                <p className="font-mono text-[11px] tracking-widest text-neutral-500">KEY RISKS</p>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-neutral-800">
                  {summary.main_risks.length > 0
                    ? summary.main_risks.map((s, i) => <li key={i}>{s}</li>)
                    : <li className="list-none pl-0 text-neutral-400">None recorded</li>}
                </ul>
              </div>
              <div>
                <p className="font-mono text-[11px] tracking-widest text-neutral-500">MISSING INFORMATION</p>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-neutral-800">
                  {summary.missing_information.length > 0
                    ? summary.missing_information.map((s, i) => <li key={i}>{s}</li>)
                    : <li className="list-none pl-0 text-neutral-400">None recorded</li>}
                </ul>
              </div>
            </section>

            <section className="mt-8 border-b border-neutral-200 pb-6">
              <p className="font-mono text-[11px] tracking-widest text-neutral-500">RECOMMENDED NEXT ACTION</p>
              <p className="mt-2 text-sm text-neutral-800">{summary.recommended_next_action}</p>
            </section>
          </>
        ) : (
          <section className="mt-8 border-b border-neutral-200 pb-6">
            <p className="text-sm text-neutral-800">
              {summary.requirements_satisfied || 'No vendor satisfied every mandatory requirement.'}
            </p>
          </section>
        )}

        <section className="mt-8">
          <p className="font-mono text-[11px] tracking-widest text-neutral-500">
            {recommendedVendor ? 'ALTERNATIVES' : 'ALL EVALUATED VENDORS'}
          </p>
          <table className="mt-3 w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-300 text-[11px] tracking-widest text-neutral-500">
                <th className="py-2 pr-4 font-normal">VENDOR</th>
                <th className="py-2 pr-4 font-normal">SCORE</th>
                <th className="py-2 font-normal">STATUS</th>
              </tr>
            </thead>
            <tbody>
              {(recommendedVendor ? otherVendors : data.ranking.map((id) => data.vendors.find((v) => v.vendor_id === id)).filter(Boolean)).map(
                (v) => (
                  <tr key={v.vendor_id} className="border-b border-neutral-100 last:border-b-0">
                    <td className="py-2 pr-4">{v.vendor_name}</td>
                    <td className="py-2 pr-4">{v.score_breakdown.overall_score.toFixed(1)}</td>
                    <td className="py-2">
                      {v.disqualified
                        ? `DISQUALIFIED${v.disqualification_reasons[0] ? ` — ${v.disqualification_reasons[0]}` : ''}`
                        : 'QUALIFIED'}
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </section>

        <footer className="mt-10 border-t border-neutral-200 pt-4 text-[10px] text-neutral-400">
          Generated by VendorIQ from real, previously computed analysis data. No values on this report were
          fabricated or estimated -- fields not extracted from a vendor's proposal are shown as "NOT PROVIDED".
        </footer>
      </div>
    </div>
  )
}
