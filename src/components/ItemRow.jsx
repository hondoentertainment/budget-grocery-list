import { comparePrice } from '../lib/grocery'
import { money, shortDate } from '../lib/format'

function PriceHint({ item, record }) {
  if (!record) return null
  const change = comparePrice(item, record)
  if (change) {
    return (
      <p className={`price-hint ${change.change > 0 ? 'up' : 'down'}`}>
        {Math.abs(change.change)}% {change.change > 0 ? 'above' : 'below'} your usual {money(change.usual)}
      </p>
    )
  }
  const { price, store, date } = record.last
  return (
    <p className="price-hint">
      Last paid {money(price)}
      {store && ` at ${store}`}, {shortDate(date)}
    </p>
  )
}

export default function ItemRow({ item, record, onChange, onRemove }) {
  return (
    <li className={`item-row ${item.inPantry ? 'in-pantry' : ''} ${item.checkedOff ? 'checked-off' : ''}`}>
      <input
        type="checkbox"
        className="item-check"
        checked={item.checkedOff}
        disabled={item.inPantry}
        onChange={(e) => onChange({ checkedOff: e.target.checked })}
        aria-label={`Picked up ${item.name}`}
      />
      <div className="item-main">
        <span className="item-name">{item.name}</span>
        <PriceHint item={item} record={record} />
        <input
          type="text"
          className="item-note-input"
          placeholder="Brand, size, notes"
          aria-label={`Note for ${item.name}`}
          value={item.note}
          onChange={(e) => onChange({ note: e.target.value })}
          maxLength={120}
        />
      </div>
      <div className="item-numbers">
        <label>
          <span>Qty</span>
          <input
            type="number"
            aria-label={`Quantity of ${item.name}`}
            value={item.qty}
            onFocus={(e) => e.target.select()}
            onChange={(e) => onChange({ qty: Math.min(99, Math.max(1, Math.round(Number(e.target.value)) || 1)) })}
            min="1"
            max="99"
            inputMode="numeric"
          />
        </label>
        <label>
          <span>$ each</span>
          <input
            type="number"
            className="price-input"
            aria-label={`Price of ${item.name}`}
            value={item.estimatedPrice}
            onChange={(e) => onChange({ estimatedPrice: e.target.value })}
            min="0"
            step="0.01"
            inputMode="decimal"
          />
        </label>
        <button
          type="button"
          className={`btn-trip ${item.inPantry ? 'on' : ''}`}
          aria-pressed={item.inPantry}
          aria-label={`Have ${item.name} at home`}
          onClick={() => onChange({ inPantry: !item.inPantry, checkedOff: false })}
        >
          At home
        </button>
        <button type="button" className="btn-remove" onClick={onRemove} aria-label={`Remove ${item.name}`}>
          ✕
        </button>
      </div>
    </li>
  )
}
