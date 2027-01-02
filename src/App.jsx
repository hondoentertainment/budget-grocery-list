import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import { LIST_FILTER } from './constants'
import {
  loadAppState,
  mergeBackup,
  newId,
  readSharedList,
  saveAppState,
  shareUrl,
  watchOtherTabs,
} from './lib/persistence'
import { addEntries, filterItems, finishTrip, parseEntry, parseIngredients, priceBook, totals } from './lib/grocery'
import { runningLow, shopPlan } from './lib/planner'
import { saveReceipt } from './lib/receipt'
import { aiEnabled } from './lib/ai'
import { download } from './lib/download'
import Toast from './components/Toast'
import ListTabs from './components/ListTabs'
import BudgetSection from './components/BudgetSection'
import ShoppingListSection from './components/ShoppingListSection'
import RunningLow from './components/RunningLow'
import ShopPlan from './components/ShopPlan'
import ReceiptSection from './components/ReceiptSection'
import FinishTrip from './components/FinishTrip'
import HistorySection from './components/HistorySection'
import StoreLinks from './components/StoreLinks'
import ValueCalculator from './components/ValueCalculator'
import AiSection from './components/AiSection'

// A shared link becomes its own list, so it never replaces what you had.
function initialState() {
  const state = loadAppState()
  const shared = readSharedList(window.location)
  if (!shared) return state
  return { ...state, lists: [...state.lists, shared], activeListId: shared.id }
}

export default function App() {
  const [app, setApp] = useState(initialState)
  const [toast, setToast] = useState(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const toastTimer = useRef(null)
  const importRef = useRef(null)

  const list = app.lists.find((l) => l.id === app.activeListId)
  const book = useMemo(() => priceBook(app.trips), [app.trips])
  const stores = useMemo(() => [...new Set(app.trips.map((t) => t.store).filter(Boolean))], [app.trips])
  const plan = useMemo(() => shopPlan(list.items, book), [list.items, book])
  const due = useMemo(() => runningLow(app.trips, list.items), [app.trips, list.items])
  const sums = totals(list)
  const toBuy = filterItems(list.items, LIST_FILTER.TO_BUY)
  const picked = filterItems(list.items, LIST_FILTER.GOT)

  const notify = useCallback((message, undo) => {
    window.clearTimeout(toastTimer.current)
    setToast({ message, undo })
    toastTimer.current = window.setTimeout(() => setToast(null), undo ? 8000 : 3500)
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the result of saving is only known here
    setSaveFailed(!saveAppState(app))
  }, [app])

  useEffect(() => watchOtherTabs(setApp), [])

  useEffect(() => {
    if (window.location.hash || window.location.search) {
      window.history.replaceState(null, '', window.location.pathname)
    }
  }, [])

  const updateList = (updater) => {
    // Undo restores a snapshot, so withdraw the offer once something newer would be lost.
    setToast(null)
    setApp((prev) => ({ ...prev, lists: prev.lists.map((l) => (l.id === prev.activeListId ? updater(l) : l)) }))
  }

  /** Apply a change that removes something, and offer to put it back. */
  const withUndo = (next, message) => {
    const before = app
    setApp(next)
    notify(message, () => setApp(before))
  }

  const add = (entries) => {
    const result = addEntries(list, entries, book)
    if (!result.added.length) {
      notify(entries.length ? 'Already on your list.' : 'No items found in that text.')
      return
    }
    updateList((l) => addEntries(l, entries, book).list)
    const n = result.added.length
    notify(n === 1 ? `Added ${result.added[0].name}.` : `Added ${n} items.`)
  }

  const copy = async (text, message) => {
    try {
      await navigator.clipboard.writeText(text)
      notify(message)
    } catch {
      notify('Your browser blocked copying.')
    }
  }

  const share = async () => {
    const url = shareUrl(list, `${window.location.origin}${window.location.pathname}`)
    if (navigator.share) {
      try {
        await navigator.share({ title: list.name, url })
        return
      } catch (e) {
        if (e.name === 'AbortError') return
      }
    }
    copy(url, 'Link copied. It holds a copy of this list, not later changes.')
  }

  const importBackup = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    try {
      const result = mergeBackup(app, await file.text())
      setApp(result.state)
      notify(`Added ${result.lists} lists and ${result.trips} trips from the backup.`)
    } catch {
      notify('That file is not a grocery list backup.')
    }
  }

  return (
    <div className="app">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <div className="container">
        <header className="header">
          <h1>Budget Grocery List</h1>
          <p>Know the total before you reach the till, and which store is cheapest for this list.</p>
        </header>

        {saveFailed && (
          <p className="over-budget-warning" role="alert">
            This browser is not saving your lists. Private browsing or full storage can cause this.
          </p>
        )}

        <ListTabs
          lists={app.lists}
          activeListId={list.id}
          onSelect={(id) => setApp((prev) => ({ ...prev, activeListId: id }))}
          onAddList={(name) => {
            const id = newId()
            setApp((prev) => ({
              ...prev,
              lists: [...prev.lists, { id, name, budget: '', items: [] }],
              activeListId: id,
            }))
          }}
          onRenameList={(name) => updateList((l) => ({ ...l, name }))}
          onDeleteList={() => {
            const lists = app.lists.filter((l) => l.id !== list.id)
            withUndo({ ...app, lists, activeListId: lists[0].id }, `Deleted ${list.name}.`)
          }}
        />

        <main id="main-content">
          <BudgetSection
            budget={list.budget}
            onBudgetChange={(budget) => updateList((l) => ({ ...l, budget }))}
            totals={sums}
          />

          <ShoppingListSection
            key={list.id}
            items={list.items}
            book={book}
            onAdd={(text) => add(text.split(',').map(parseEntry))}
            onPaste={(text) => add(parseIngredients(text))}
            onChangeItem={(id, patch) =>
              updateList((l) => ({ ...l, items: l.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }))
            }
            onRemoveItem={(item) =>
              withUndo(
                {
                  ...app,
                  lists: app.lists.map((l) =>
                    l.id === list.id ? { ...l, items: l.items.filter((i) => i.id !== item.id) } : l,
                  ),
                },
                `Removed ${item.name}.`,
              )
            }
            onClear={() =>
              withUndo(
                { ...app, lists: app.lists.map((l) => (l.id === list.id ? { ...l, items: [] } : l)) },
                'List cleared.',
              )
            }
            notify={notify}
          />

          {picked.length > 0 && (
            <FinishTrip
              count={picked.length}
              inCart={sums.inCart}
              stores={stores}
              onFinish={(details) =>
                withUndo(finishTrip(app, { ...details, date: new Date().toISOString() }), 'Trip saved.')
              }
            />
          )}

          {due.length > 0 && <RunningLow due={due} onAdd={(items) => add(items.map(({ name }) => ({ name, qty: 1 })))} />}
          {plan && <ShopPlan plan={plan} onCopy={copy} />}
          <ReceiptSection
            knownNames={[...list.items.map((i) => i.name), ...[...book.values()].map((r) => r.name)]}
            stores={stores}
            aliases={app.aliases}
            onSave={(receipt) => withUndo(saveReceipt(app, receipt), 'Receipt saved.')}
          />
          {toBuy.length > 0 && <StoreLinks items={toBuy} onCopy={copy} />}
          <ValueCalculator />
          {aiEnabled && <AiSection items={toBuy} onAddNames={(names) => add(names.map(parseEntry))} />}

          <HistorySection
            trips={app.trips}
            book={book}
            onShopAgain={(trip) => add(trip.items.map(({ name, qty }) => ({ name, qty })))}
            onDeleteTrip={(trip) =>
              withUndo({ ...app, trips: app.trips.filter((t) => t.id !== trip.id) }, 'Trip deleted.')
            }
          />

          <section className="button-row" aria-label="Share and back up">
            <button type="button" className="btn btn-secondary btn-tiny" disabled={!list.items.length} onClick={share}>
              Share this list
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-tiny"
              onClick={() => download('grocery-backup.json', JSON.stringify(app, null, 2), 'application/json')}
            >
              Back up everything
            </button>
            <button type="button" className="btn btn-secondary btn-tiny" onClick={() => importRef.current.click()}>
              Restore a backup
            </button>
            <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={importBackup} />
          </section>
          <p className="hint">Lists and history stay in this browser. Back up before clearing browser data.</p>
        </main>
      </div>

      <Toast
        toast={toast}
        onAction={() => {
          toast.undo()
          setToast(null)
        }}
      />
    </div>
  )
}
