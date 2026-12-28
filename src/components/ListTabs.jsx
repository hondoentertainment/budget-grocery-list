import { useState } from 'react'

export default function ListTabs({ lists, activeListId, onSelect, onAddList, onRenameList, onDeleteList }) {
  // null, 'new' or 'rename'
  const [editing, setEditing] = useState(null)
  const [draft, setDraft] = useState('')
  const active = lists.find((l) => l.id === activeListId)

  const open = (mode, name) => {
    setEditing(mode)
    setDraft(name)
  }

  const submit = (e) => {
    e.preventDefault()
    const name = draft.trim()
    if (editing === 'new') onAddList(name || `List ${lists.length + 1}`)
    else if (name) onRenameList(name)
    setEditing(null)
  }

  return (
    <nav className="list-tabs" aria-label="Shopping lists">
      <div className="list-tabs-scroll">
        {lists.map((list) => (
          <button
            key={list.id}
            type="button"
            aria-current={list.id === activeListId ? 'true' : undefined}
            className={`list-tab ${list.id === activeListId ? 'active' : ''}`}
            onClick={() => onSelect(list.id)}
          >
            <span className="list-tab-name">{list.name}</span>
            <span className="list-tab-meta">{list.items.filter((i) => !i.inPantry && !i.checkedOff).length}</span>
          </button>
        ))}
        {!editing && (
          <button type="button" className="list-tab list-tab-add" onClick={() => open('new', '')}>
            + New list
          </button>
        )}
      </div>
      {editing ? (
        <form className="list-tab-new" onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && setEditing(null)}>
          <input
            type="text"
            autoFocus
            aria-label={editing === 'new' ? 'New list name' : 'List name'}
            placeholder="List name"
            value={draft}
            maxLength={80}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" className="btn btn-primary btn-tiny">
            Save
          </button>
          <button type="button" className="btn btn-secondary btn-tiny" onClick={() => setEditing(null)}>
            Cancel
          </button>
        </form>
      ) : (
        <div className="list-tab-actions">
          <button type="button" className="btn btn-ghost btn-tiny" onClick={() => open('rename', active.name)}>
            Rename
          </button>
          {lists.length > 1 && (
            <button type="button" className="btn btn-ghost btn-tiny" onClick={onDeleteList}>
              Delete list
            </button>
          )}
        </div>
      )}
    </nav>
  )
}
