import { useState } from 'react'
import { LIST_FILTER, STAPLES } from '../constants'
import { filterItems, groupByCategory, itemKey } from '../lib/grocery'
import { useVoice } from '../lib/useVoice'
import ItemRow from './ItemRow'

const FILTERS = [
  { id: LIST_FILTER.ALL, label: 'All' },
  { id: LIST_FILTER.TO_BUY, label: 'To buy' },
  { id: LIST_FILTER.GOT, label: 'Picked up' },
  { id: LIST_FILTER.PANTRY, label: 'At home' },
]

export default function ShoppingListSection({ items, book, onAdd, onPaste, onChangeItem, onRemoveItem, onClear, notify }) {
  const [text, setText] = useState('')
  const [filter, setFilter] = useState(LIST_FILTER.ALL)
  const [pasting, setPasting] = useState(false)
  const [pasted, setPasted] = useState('')
  const voice = useVoice(onAdd, notify)
  const groups = groupByCategory(filterItems(items, filter))

  const submit = (e) => {
    e.preventDefault()
    if (!text.trim()) return
    onAdd(text)
    setText('')
  }

  const submitPaste = (e) => {
    e.preventDefault()
    onPaste(pasted)
    setPasted('')
    setPasting(false)
  }

  return (
    <section className="card" aria-labelledby="list-heading">
      <h2 id="list-heading">Shopping list</h2>

      <form className="input-group" onSubmit={submit}>
        <input
          type="text"
          aria-label="Add items"
          placeholder="Try: 2 milk $3.50, eggs, bread"
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoComplete="off"
          enterKeyHint="done"
        />
        <button type="submit" className="btn btn-primary">
          Add
        </button>
        {voice.supported && (
          <button
            type="button"
            className={`btn btn-secondary btn-mic ${voice.listening ? 'listening' : ''}`}
            onClick={voice.start}
            aria-label={voice.listening ? 'Listening' : 'Add items by voice'}
          >
            {voice.listening ? '●' : '🎤'}
          </button>
        )}
      </form>

      <div className="staples-tray" role="group" aria-label="Quick add">
        {STAPLES.map((staple) => (
          <button key={staple.name} type="button" className="staple-chip" onClick={() => onAdd(staple.name)}>
            <span aria-hidden="true">{staple.icon}</span> {staple.name}
          </button>
        ))}
        <button type="button" className="staple-chip" aria-expanded={pasting} onClick={() => setPasting(!pasting)}>
          Paste a recipe
        </button>
      </div>

      {pasting && (
        <form className="paste-form" onSubmit={submitPaste}>
          <label htmlFor="paste">Paste the ingredients, one per line</label>
          <textarea
            id="paste"
            rows="6"
            placeholder={'1 1/2 cups flour\n2 eggs\n1 onion, diced'}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" disabled={!pasted.trim()}>
            Add ingredients
          </button>
        </form>
      )}

      {items.length > 0 && (
        <div className="list-filter-chips" role="group" aria-label="Filter list">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`filter-chip ${filter === f.id ? 'active' : ''}`}
              onClick={() => setFilter(f.id)}
              aria-pressed={filter === f.id}
            >
              {f.label} ({filterItems(items, f.id).length})
            </button>
          ))}
          <button type="button" className="filter-chip" onClick={onClear}>
            Clear list
          </button>
        </div>
      )}

      {groups.map((group) => (
        <div key={group.key} className="category-group">
          <h3 className="category-header">
            <span aria-hidden="true">{group.icon}</span> {group.label}
          </h3>
          <ul className="item-list">
            {group.items.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                record={book.get(itemKey(item.name))}
                onChange={(patch) => onChangeItem(item.id, patch)}
                onRemove={() => onRemoveItem(item)}
              />
            ))}
          </ul>
        </div>
      ))}
      {!groups.length && (
        <p className="empty-state">
          {items.length
            ? 'Nothing here. Choose “All” to see the whole list.'
            : 'Your list is empty. Add a few items, or paste the ingredients from a recipe.'}
        </p>
      )}
    </section>
  )
}
