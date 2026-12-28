import { useState } from 'react'
import { spending, tripsCsv } from '../lib/grocery'
import { money, shortDate } from '../lib/format'
import { download } from '../lib/download'

function SpendChart({ months }) {
  const max = Math.max(...months.map((m) => m.total), 1)
  return (
    <ol className="spend-chart" aria-label="Spending by month">
      {months.map((m) => (
        <li key={m.key}>
          <span className="spend-value">{m.total ? money(m.total) : ''}</span>
          <span className="spend-bar" style={{ height: `${(m.total / max) * 100}%` }} />
          <span className="spend-month">{m.label}</span>
        </li>
      ))}
    </ol>
  )
}

function PriceBook({ book }) {
  const [query, setQuery] = useState('')
  const records = [...book.values()]
    .filter((r) => r.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name))
  return (
    <>
      <h3>Price book</h3>
      <input
        type="search"
        aria-label="Search prices"
        placeholder="Search what you paid"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Last</th>
              <th scope="col">Usual</th>
              <th scope="col">Cheapest store</th>
            </tr>
          </thead>
          <tbody>
            {records.map((r) => (
              <tr key={r.key}>
                <th scope="row">{r.name}</th>
                <td>{money(r.last.price)}</td>
                <td>{money(r.usual)}</td>
                <td>{r.stores.length > 1 ? `${r.stores[0].store}, ${money(r.stores[0].price)}` : 'One store so far'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

export default function HistorySection({ trips, book, onShopAgain, onDeleteTrip }) {
  if (!trips.length) {
    return (
      <section className="card" aria-labelledby="history-heading">
        <h2 id="history-heading">Spending and prices</h2>
        <p className="empty-state">
          Tick off items as you shop, then finish the trip. Your spending and what you paid for each item show up here.
        </p>
      </section>
    )
  }
  const stats = spending(trips)
  return (
    <section className="card" aria-labelledby="history-heading">
      <h2 id="history-heading">Spending and prices</h2>
      <dl className="stats">
        <div>
          <dt>This month</dt>
          <dd>{money(stats.thisMonth)}</dd>
        </div>
        <div>
          <dt>Average trip</dt>
          <dd>{money(stats.average)}</dd>
        </div>
        {stats.budgeted > 0 && (
          <div>
            <dt>Within budget</dt>
            <dd>
              {stats.withinBudget} of {stats.budgeted}
            </dd>
          </div>
        )}
      </dl>
      <SpendChart months={stats.months} />
      {book.size > 0 && <PriceBook book={book} />}
      <h3>Trips</h3>
      <ul className="trips">
        {trips.map((trip) => (
          <li key={trip.id}>
            <details>
              <summary>
                <span>
                  {shortDate(trip.date)}
                  {trip.store && `, ${trip.store}`}
                </span>
                <strong>{money(trip.total)}</strong>
              </summary>
              <p>{trip.items.map((i) => (i.qty > 1 ? `${i.qty} ${i.name}` : i.name)).join(', ')}</p>
              <button type="button" className="btn btn-secondary btn-tiny" onClick={() => onShopAgain(trip)}>
                Shop again
              </button>
              <button type="button" className="btn btn-ghost btn-tiny" onClick={() => onDeleteTrip(trip)}>
                Delete trip
              </button>
            </details>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="btn btn-secondary btn-tiny"
        onClick={() => download('grocery-trips.csv', tripsCsv(trips), 'text/csv')}
      >
        Download as spreadsheet (CSV)
      </button>
    </section>
  )
}
