import { useState } from 'react'
import { money } from '../lib/format'

export default function FinishTrip({ count, inCart, stores, onFinish }) {
  const [store, setStore] = useState(stores[0] ?? '')
  const [receipt, setReceipt] = useState('')

  const submit = (e) => {
    e.preventDefault()
    onFinish({ store, receiptTotal: receipt })
    setReceipt('')
  }

  return (
    <form className="card finish-trip" onSubmit={submit} aria-labelledby="finish-heading">
      <h2 id="finish-heading">Finish this trip</h2>
      <p className="hint">
        Saves the {count} picked-up {count === 1 ? 'item' : 'items'} and prices, and takes them off the list.
      </p>
      <div className="input-group">
        <input
          type="text"
          aria-label="Store"
          placeholder="Store"
          list="stores"
          value={store}
          maxLength={80}
          onChange={(e) => setStore(e.target.value)}
        />
        <datalist id="stores">
          {stores.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <input
          type="number"
          aria-label="Receipt total, if different"
          placeholder={`Receipt total (${money(inCart)})`}
          value={receipt}
          onChange={(e) => setReceipt(e.target.value)}
          min="0"
          step="0.01"
          inputMode="decimal"
        />
        <button type="submit" className="btn btn-success">
          Finish trip
        </button>
      </div>
    </form>
  )
}
