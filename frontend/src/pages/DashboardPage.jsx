import { useState } from 'react'

const tabs = [
  'Vendor Ranking',
  'Score Breakdown',
  'Requirement Comparison',
  'Risk Analysis',
  'Missing Information',
]

export function DashboardPage() {
  const [activeTab, setActiveTab] = useState(tabs[0])

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-6 py-10">
      <section className="rounded-lg border border-slate-200 bg-white p-8">
        <h2 className="text-lg font-semibold text-slate-900">Decision Summary</h2>
        <p className="mt-2 text-sm text-slate-500">
          Recommended vendor, overall score, requirement compliance, strengths, risks, missing
          information, and next action will appear here once the decision engine is built
          (Phases 2-4).
        </p>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex gap-1 border-b border-slate-200 px-4 pt-3">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`rounded-t-md px-3 py-2 text-sm font-medium transition-colors ${
                activeTab === tab
                  ? 'border border-b-0 border-slate-200 bg-white text-indigo-600'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
        <div className="p-8 text-sm text-slate-500">
          {activeTab} will be available once vendors have been analyzed.
        </div>
      </section>
    </div>
  )
}
