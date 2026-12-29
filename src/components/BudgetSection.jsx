import { money } from '../lib/format'

export default function BudgetSection({ budget, onBudgetChange, totals }) {
  const over = totals.budget > 0 && totals.left < 0
  return (
    <section className="card budget-card" aria-labelledby="budget-heading">
      <div className="budget-line">
        <h2 id="budget-heading">Budget</h2>
        <div className="input-wrapper">
          <span className="input-prefix" aria-hidden="true">
            $
          </span>
          <input
            type="number"
            className="has-prefix"
            aria-label="Budget in dollars"
            placeholder="Set a budget"
            value={budget}
            onChange={(e) => onBudgetChange(e.target.value)}
            min="0"
            step="0.01"
            inputMode="decimal"
          />
        </div>
        <dl className="budget-figures">
          <div>
            <dt>List total</dt>
            <dd className={over ? 'over-budget' : ''} data-testid="estimated">
              {money(totals.estimated)}
            </dd>
          </div>
          <div>
            <dt>In cart</dt>
            <dd data-testid="in-cart">{money(totals.inCart)}</dd>
          </div>
        </dl>
      </div>
      {totals.budget > 0 && (
        <>
          <div
            className="progress-bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(totals.progress)}
            aria-label="Budget used"
          >
            <div className={`progress-fill ${over ? 'over-budget' : ''}`} style={{ width: `${totals.progress}%` }} />
          </div>
          <p className={over ? 'over-budget-warning' : 'budget-left'} role="status">
            {over ? `Over budget by ${money(-totals.left)}` : `${money(totals.left)} left`}
          </p>
        </>
      )}
      {totals.unpriced > 0 && totals.estimated > 0 && (
        <p className="hint">
          {totals.unpriced} {totals.unpriced === 1 ? 'item has' : 'items have'} no price yet, so the total will be higher.
        </p>
      )}
    </section>
  )
}
