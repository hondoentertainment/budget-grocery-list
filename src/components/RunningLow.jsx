export default function RunningLow({ due, onAdd }) {
  return (
    <section className="card" aria-labelledby="due-heading">
      <h2 id="due-heading">Probably running low</h2>
      <ul className="item-list">
        {due.map((d) => (
          <li key={d.name} className="result-item">
            <span>
              <strong>{d.name}</strong>{' '}
              <span className="price-hint">
                about every {d.every} {d.every === 1 ? 'day' : 'days'}, last bought {d.since} {d.since === 1 ? 'day' : 'days'} ago
              </span>
            </span>
            <button type="button" className="btn btn-secondary btn-tiny" aria-label={`Add ${d.name}`} onClick={() => onAdd([d])}>
              Add
            </button>
          </li>
        ))}
      </ul>
      {due.length > 1 && (
        <button type="button" className="btn btn-secondary btn-tiny" onClick={() => onAdd(due)}>
          Add all {due.length}
        </button>
      )}
    </section>
  )
}
