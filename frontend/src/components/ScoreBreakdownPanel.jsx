import { ScoreBar } from './ScoreBar'

const CATEGORY_LABELS = {
  price: 'PRICE',
  technical_fit: 'TECHNICAL FIT',
  sla: 'SLA',
  implementation: 'IMPLEMENTATION',
  support: 'SUPPORT',
  contract_terms: 'CONTRACT TERMS',
}

export function ScoreBreakdownPanel({ vendorAnalysis }) {
  if (!vendorAnalysis) return null

  return (
    <div>
      <div className="divide-y divide-line">
        {vendorAnalysis.score_breakdown.categories.map((category, index) => (
          <ScoreBar
            key={category.category}
            label={CATEGORY_LABELS[category.category] ?? category.category.toUpperCase()}
            score={category.score}
            delay={index * 0.05}
          />
        ))}
      </div>
    </div>
  )
}
