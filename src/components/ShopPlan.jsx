import { money, shortDate } from '../lib/format'
import { planText } from '../lib/planner'

function Stop({ stop }) {
  return (
    <details className="plan-stop">
      <summary>
        <strong>{stop.store}</strong>
        <span>
          {stop.lines.length} {stop.lines.length === 1 ? 'item' : 'items'}, about {money(stop.total)}
        </span>
      </summary>
      <ul>
        {stop.lines.map((l) => (
          <li key={l.name}>
            {l.qty > 1 && `${l.qty} `}
            {l.name}, {money(l.price)} {l.guess ? '(your usual price, not seen here)' : `(${shortDate(l.date)})`}
          </li>
        ))}
      </ul>
    </details>
  )
}

export default function ShopPlan({ plan, onCopy }) {
  const [best, ...others] = plan.single
  const { split } = plan
  return (
    <section className="card" aria-labelledby="plan-heading">
      <h2 id="plan-heading">Where to shop</h2>
      <p className="plan-answer" data-testid="plan-answer">
        {split?.worthIt
          ? `Two stops save about ${money(split.saving)}: ${split.stops.map((s) => s.store).join(', then ')}.`
          : `Go to ${best.store}. ${split ? `A second stop would save only ${money(split.saving)}.` : 'No second stop would save anything.'}`}
      </p>
      {(split?.worthIt ? split.stops : [best]).map((s) => (
        <Stop key={s.store} stop={s} />
      ))}
      <h3>Everything in one stop</h3>
      <table>
        <thead>
          <tr>
            <th scope="col">Store</th>
            <th scope="col">About</th>
            <th scope="col">Prices you have seen there</th>
          </tr>
        </thead>
        <tbody>
          {[best, ...others].map((s) => (
            <tr key={s.store}>
              <th scope="row">{s.store}</th>
              <td>{money(s.total)}</td>
              <td>
                {s.lines.length - s.guesses} of {s.lines.length}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint">
        Uses the last price you paid at each store.
        {plan.unknown.length > 0 && ` Not counted, because you have never bought ${plan.unknown.length === 1 ? 'it' : 'them'}: ${plan.unknown.join(', ')}.`}
      </p>
      <button type="button" className="btn btn-secondary btn-tiny" onClick={() => onCopy(planText(plan), 'Shopping plan copied.')}>
        Copy plan
      </button>
    </section>
  )
}
