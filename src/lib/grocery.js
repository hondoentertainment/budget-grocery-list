import { CATEGORIES, LIST_FILTER } from '../constants.js'
import { newId, normalizeItem } from './persistence.js'

const singular = (word) => {
  if (word.length < 4 || word.endsWith('ss')) return word
  if (word.endsWith('ies')) return `${word.slice(0, -3)}y`
  if (/(?:ch|sh|x|to)es$/.test(word)) return word.slice(0, -2)
  return word.replace(/s$/, '')
}

/** The form used to match the same product across lists and trips. */
export const itemKey = (name) =>
  String(name)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}%]+/gu, ' ')
    .trim()
    .split(' ')
    .map(singular)
    .join(' ')

export function getCategory(name) {
  const key = ` ${itemKey(name)} `
  if (key.includes(' frozen ')) return 'FROZEN'
  if (key.includes(' canned ')) return 'PANTRY'
  let best = { words: 0, at: -1, category: 'OTHER' }
  for (const [category, { keywords }] of Object.entries(CATEGORIES)) {
    for (const keyword of keywords) {
      const at = key.lastIndexOf(` ${keyword} `)
      const words = keyword.split(' ').length
      if (at >= 0 && (words > best.words || (words === best.words && at > best.at))) {
        best = { words, at, category }
      }
    }
  }
  return best.category
}

const FRACTIONS = { '¼': '1/4', '½': '1/2', '¾': '3/4', '⅓': '1/3', '⅔': '2/3', '⅛': '1/8' }
const NUMBER = String.raw`\d+(?:\.\d+)?(?:\s+\d+\/\d+|\/\d+)?(?:\s*(?:-|–|to)\s*\d+(?:\.\d+|\/\d+)?)?`
const UNIT =
  'cups?|c|tbsps?|tablespoons?|tsps?|teaspoons?|oz|ounces?|lbs?|pounds?|g|grams?|kg|ml|l|liters?|quarts?|pints?|gallons?|cans?|jars?|packages?|pkgs?|packs?|bunch(?:es)?|cloves?|heads?|sticks?|slices?|bags?|boxes|box|bottles?|dozen|pinch'
const MEASURED = new RegExp(String.raw`^(${NUMBER})\s*(${UNIT})\.?\s+(?:of\s+)?(.+)$`, 'i')

/** Read "2 milk $3.50" or "1 1/2 cups flour" into a name, quantity, note and price. */
export function parseEntry(text) {
  let name = String(text)
    .replace(/[¼½¾⅓⅔⅛]/g, (c) => ` ${FRACTIONS[c]}`)
    .replace(/\s+/g, ' ')
    .trim()
  let price = ''
  let qty = 1
  let note = ''

  name = name.replace(/\s*(?:@\s*)?\$(\d+(?:\.\d{1,2})?)$/, (_, p) => {
    price = p
    return ''
  })
  const measured = name.match(MEASURED)
  const before = name.match(/^(\d{1,2})(?:\s*x)?\s+(.+)$/i)
  const after = name.match(/^(.+?)\s+x\s*(\d{1,2})$/i)
  if (measured) {
    note = `${measured[1]} ${measured[2]}`
    name = measured[3]
  } else if (before && Number(before[1]) > 0) {
    qty = Number(before[1])
    name = before[2]
  } else if (after && Number(after[2]) > 0) {
    qty = Number(after[2])
    name = after[1]
  }
  return { name: name.trim(), qty, note, price }
}

/** Turn a pasted ingredient list into entries, one per line. */
export function parseIngredients(text) {
  return String(text)
    .split(/\n/)
    .map((line) => line.replace(/^[\s\-*•▢☐]+/, '').trim())
    .filter((line) => line && !line.endsWith(':'))
    .map((line) =>
      parseEntry(
        line
          .replace(/\([^)]*\)/g, ' ')
          .replace(/,.*$/, '')
          .replace(/\s+(?:to taste|for serving|as needed|optional)$/i, ''),
      ),
    )
    .filter((entry) => /\p{L}/u.test(entry.name))
}

export const lineTotal = (item) => (parseFloat(item.estimatedPrice) || 0) * (item.qty || 1)
const sum = (items) => Math.round(items.reduce((total, i) => total + lineTotal(i), 0) * 100) / 100

export function totals(list) {
  const buying = list.items.filter((i) => !i.inPantry)
  const budget = parseFloat(list.budget) || 0
  const estimated = sum(buying)
  return {
    budget,
    estimated,
    inCart: sum(buying.filter((i) => i.checkedOff)),
    unpriced: buying.filter((i) => !(parseFloat(i.estimatedPrice) > 0)).length,
    left: Math.round((budget - estimated) * 100) / 100,
    progress: budget ? Math.min(100, (estimated / budget) * 100) : 0,
  }
}

export function filterItems(items, filter) {
  if (filter === LIST_FILTER.TO_BUY) return items.filter((i) => !i.inPantry && !i.checkedOff)
  if (filter === LIST_FILTER.PANTRY) return items.filter((i) => i.inPantry)
  if (filter === LIST_FILTER.GOT) return items.filter((i) => i.checkedOff)
  return items
}

export const groupByCategory = (items) =>
  Object.entries(CATEGORIES)
    .map(([key, { label, icon }]) => ({ key, label, icon, items: items.filter((i) => i.category === key) }))
    .filter((group) => group.items.length)

/** What each product has cost, newest first, read from finished trips. */
export function priceBook(trips) {
  const book = new Map()
  for (const trip of [...trips].sort((a, b) => b.date.localeCompare(a.date))) {
    for (const { name, price } of trip.items) {
      if (!(price > 0)) continue
      const key = itemKey(name)
      if (!book.has(key)) book.set(key, { key, name, entries: [] })
      book.get(key).entries.push({ price, store: trip.store, date: trip.date })
    }
  }
  for (const record of book.values()) {
    const sorted = record.entries.map((e) => e.price).sort((a, b) => a - b)
    const middle = sorted.length >> 1
    record.usual = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
    record.last = record.entries[0]
    // Latest price at each named store, so an old bargain doesn't win forever.
    const stores = new Map()
    for (const entry of record.entries) {
      const key = entry.store.toLowerCase()
      if (key && !stores.has(key)) stores.set(key, entry)
    }
    record.stores = [...stores.values()].sort((a, b) => a.price - b.price)
  }
  return book
}

/** How a price compares with what was paid before, or null when there is nothing to say. */
export function comparePrice(item, record) {
  const price = parseFloat(item.estimatedPrice)
  if (!record || !(price > 0)) return null
  const change = Math.round((price / record.usual - 1) * 100)
  if (Math.abs(change) < 10) return null
  return { change, usual: record.usual }
}

/** Add entries to a list, skipping ones already there and filling in the last price paid. */
export function addEntries(list, entries, book) {
  const have = new Set(list.items.map((i) => itemKey(i.name)))
  const added = []
  for (const entry of entries) {
    const key = itemKey(entry.name)
    if (!key || have.has(key)) continue
    have.add(key)
    added.push(
      normalizeItem({
        name: entry.name,
        qty: entry.qty,
        note: entry.note,
        estimatedPrice: entry.price || String(book.get(key)?.last.price ?? ''),
        category: getCategory(entry.name),
      }),
    )
  }
  return { list: added.length ? { ...list, items: [...list.items, ...added] } : list, added }
}

/** Move picked-up items off the active list and into the trip history. */
export function finishTrip(state, { store = '', receiptTotal = '', date }) {
  const list = state.lists.find((l) => l.id === state.activeListId)
  const picked = list.items.filter((i) => i.checkedOff && !i.inPantry)
  if (!picked.length) return state
  const paid = parseFloat(receiptTotal)
  const trip = {
    id: newId(),
    date,
    store: store.trim(),
    listName: list.name,
    budget: parseFloat(list.budget) || 0,
    total: paid > 0 ? paid : sum(picked),
    items: picked.map((i) => ({
      name: i.name,
      qty: i.qty,
      price: parseFloat(i.estimatedPrice) || 0,
      category: i.category,
    })),
  }
  return {
    ...state,
    trips: [trip, ...state.trips],
    lists: state.lists.map((l) =>
      l.id === list.id ? { ...l, items: l.items.filter((i) => !picked.includes(i)) } : l,
    ),
  }
}

const monthKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

export function spending(trips, now = new Date()) {
  const months = Array.from({ length: 6 }, (_, i) => {
    const start = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)
    return { key: monthKey(start), label: start.toLocaleDateString('en-US', { month: 'short' }), total: 0 }
  })
  for (const trip of trips) {
    const month = months.find((m) => m.key === monthKey(new Date(trip.date)))
    if (month) month.total += trip.total
  }
  const budgeted = trips.filter((t) => t.budget > 0)
  return {
    months,
    thisMonth: months[5].total,
    average: trips.length ? trips.reduce((s, t) => s + t.total, 0) / trips.length : 0,
    budgeted: budgeted.length,
    withinBudget: budgeted.filter((t) => t.total <= t.budget).length,
  }
}

export function tripsCsv(trips) {
  // A leading =, +, - or @ would run as a formula in a spreadsheet.
  const cell = (value) => `"${String(value).replace(/^([=+\-@\t])/, "'$1").replaceAll('"', '""')}"`
  const rows = trips.flatMap((t) =>
    t.items.map((i) => [t.date.slice(0, 10), t.store, t.listName, i.name, i.qty, i.price, (i.qty * i.price).toFixed(2)]),
  )
  return [['Date', 'Store', 'List', 'Item', 'Quantity', 'Price each', 'Line total'], ...rows]
    .map((row) => row.map(cell).join(','))
    .join('\n')
}

export function compareUnitPrices({ p1, w1, p2, w2 }) {
  const [a, b] = [parseFloat(p1) / parseFloat(w1), parseFloat(p2) / parseFloat(w2)]
  if (![a, b].every((v) => v > 0 && Number.isFinite(v))) return null
  if (Math.abs(a - b) < 1e-9) return 'Both cost the same per unit.'
  const saved = Math.round((1 - Math.min(a, b) / Math.max(a, b)) * 100)
  return `Option ${a < b ? 1 : 2} is cheaper per unit${saved ? ` by ${saved}%` : ''}.`
}
