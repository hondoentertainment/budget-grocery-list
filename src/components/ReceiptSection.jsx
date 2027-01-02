import { useRef, useState } from 'react'
import { money } from '../lib/format'
import { matchName, parseReceipt } from '../lib/receipt'

export default function ReceiptSection({ knownNames, stores, aliases, onSave }) {
  const [text, setText] = useState('')
  const [draft, setDraft] = useState(null)
  const [status, setStatus] = useState('')
  const fileRef = useRef(null)

  const review = (source) => {
    const found = parseReceipt(source)
    if (!found.items.length) {
      setText(source)
      setStatus('No prices found. Try a flatter, brighter photo, or fix the text below.')
      return
    }
    setStatus('')
    setDraft({
      ...found,
      store: stores.find((s) => s.toLowerCase() === found.store.toLowerCase()) ?? found.store,
      total: found.total ? String(found.total) : '',
      items: found.items.map((i, id) => ({ id, ...i, price: String(i.price), ...matchName(i.raw, aliases, knownNames) })),
    })
  }

  const readFile = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    try {
      setStatus('Getting the reader ready')
      const { readPhoto } = await import('../lib/ocr')
      review(await readPhoto(file, setStatus))
    } catch {
      setStatus('That photo could not be read here. Paste the receipt text instead.')
    }
  }

  const change = (id, patch) =>
    setDraft((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }))
  const added = draft?.items.reduce((sum, i) => sum + (parseFloat(i.price) || 0) * i.qty, 0) ?? 0
  const gap = draft && parseFloat(draft.total) > 0 ? parseFloat(draft.total) - added : 0

  const save = (e) => {
    e.preventDefault()
    onSave({
      ...draft,
      total: parseFloat(draft.total) || 0,
      items: draft.items.map((i) => ({ ...i, price: parseFloat(i.price) || 0 })),
    })
    setDraft(null)
    setText('')
  }

  return (
    <section className="card" aria-labelledby="receipt-heading">
      <h2 id="receipt-heading">Add a receipt</h2>
      {!draft && (
        <>
          <p className="hint">
            Fills in every price at once. The photo is read on this device and never uploaded.
          </p>
          <div className="button-row">
            <button type="button" className="btn btn-primary" disabled={/ready$|%$/.test(status)} onClick={() => fileRef.current.click()}>
              Photo of a receipt
            </button>
            <input ref={fileRef} type="file" accept="image/*" hidden data-testid="receipt-photo" onChange={readFile} />
          </div>
          <p className="hint" role="status">{status}</p>
          <details open={text ? true : undefined}>
            <summary>Or paste the text</summary>
            <form
              className="paste-form"
              onSubmit={(e) => {
                e.preventDefault()
                review(text)
              }}
            >
              <textarea
                rows="6"
                aria-label="Receipt text"
                placeholder={'ALDI\nWHOLE MILK GAL   3.19\nBANANAS   1.24\nTOTAL   4.43'}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <button type="submit" className="btn btn-secondary" disabled={!text.trim()}>
                Read text
              </button>
            </form>
          </details>
        </>
      )}
      {draft && (
        <form onSubmit={save}>
          <p className="hint">Check the names and prices. Rename a line once and the app knows it next time.</p>
          <div className="input-group receipt-head">
            <input type="text" aria-label="Receipt store" placeholder="Store" value={draft.store} maxLength={80} onChange={(e) => setDraft({ ...draft, store: e.target.value })} />
            <input type="date" aria-label="Receipt date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
            <input type="number" aria-label="Receipt total" placeholder="Total" min="0" step="0.01" value={draft.total} onChange={(e) => setDraft({ ...draft, total: e.target.value })} />
          </div>
          <ul className="item-list">
            {draft.items.map((i) => (
              <li key={i.id} className="receipt-line">
                <div>
                  <input type="text" aria-label={`Name for ${i.raw}`} value={i.name} onChange={(e) => change(i.id, { name: e.target.value })} />
                  {i.name.toLowerCase() !== i.raw.toLowerCase() && <span className="price-hint">Printed as {i.raw}</span>}
                </div>
                <input type="number" aria-label={`Quantity for ${i.raw}`} min="1" max="99" value={i.qty} onChange={(e) => change(i.id, { qty: Math.max(1, Math.round(Number(e.target.value)) || 1) })} />
                <input type="number" aria-label={`Price for ${i.raw}`} min="0" step="0.01" value={i.price} onChange={(e) => change(i.id, { price: e.target.value })} />
                <button type="button" className="btn-remove" aria-label={`Leave out ${i.raw}`} onClick={() => setDraft({ ...draft, items: draft.items.filter((x) => x.id !== i.id) })}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
          <p className="hint" role="status">
            Lines add up to {money(added)}.
            {gap > 0.01 && ` The total is ${money(gap)} more, which may be tax or a missed line.`}
            {gap < -0.01 && ` The total is ${money(-gap)} less, so a line may be misread.`}
          </p>
          <div className="button-row">
            <button type="submit" className="btn btn-success" disabled={!draft.items.length}>
              Save receipt
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setDraft(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
