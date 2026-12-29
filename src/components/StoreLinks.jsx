import { RETAILERS } from '../constants'

const link = (retailer, item) => retailer.url(encodeURIComponent(item.name))

export default function StoreLinks({ items, onCopy }) {
  return (
    <details className="card">
      <summary>
        <h2>Compare online ({items.length})</h2>
      </summary>
      <p className="hint">Opens each store’s own search, cheapest first. Prices are not copied back here.</p>
      <ul className="results-list">
        {items.map((item) => (
          <li key={item.id} className="result-item">
            <span>{item.name}</span>
            <div className="result-actions">
              {RETAILERS.map((r) => (
                <a
                  key={r.id}
                  href={link(r, item)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`retailer-link ${r.id}`}
                  aria-label={`Search ${r.label} for ${item.name}`}
                >
                  {r.label}
                </a>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <div className="button-row">
        {RETAILERS.map((r) => (
          <button
            key={r.id}
            type="button"
            className="btn btn-secondary btn-tiny"
            onClick={() => onCopy(items.map((i) => link(r, i)).join('\n'), `${r.label} links copied.`)}
          >
            Copy {r.label} links
          </button>
        ))}
      </div>
    </details>
  )
}
