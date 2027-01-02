const STORAGE_KEY = 'grocery-app-v1'
const LEGACY_ITEMS = 'grocery-items'
const LEGACY_BUDGET = 'grocery-budget'

export function newId() {
  return globalThis.crypto?.randomUUID?.() ?? `id-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

const text = (value, max = 200) => (value == null || typeof value === 'object' ? '' : String(value).slice(0, max))
const amount = (value) => (Number(value) > 0 && Number.isFinite(Number(value)) ? Number(value) : 0)
const array = (value) => (Array.isArray(value) ? value : [])

export function normalizeItem(raw) {
  return {
    id: text(raw?.id) || newId(),
    name: text(raw?.name),
    qty: Math.min(99, Math.max(1, Math.round(Number(raw?.qty)) || 1)),
    inPantry: !!raw?.inPantry,
    checkedOff: !!raw?.checkedOff,
    estimatedPrice: text(raw?.estimatedPrice, 12),
    category: text(raw?.category) || 'OTHER',
    note: text(raw?.note, 120),
  }
}

function normalizeList(raw) {
  return {
    id: text(raw?.id) || newId(),
    name: text(raw?.name, 80) || 'List',
    budget: text(raw?.budget, 12),
    items: array(raw?.items).map(normalizeItem).filter((i) => i.name),
  }
}

function normalizeTrip(raw) {
  if (Number.isNaN(Date.parse(raw?.date))) return null
  return {
    id: text(raw.id) || newId(),
    date: new Date(raw.date).toISOString(),
    store: text(raw.store, 80),
    listName: text(raw.listName, 80),
    budget: amount(raw.budget),
    total: amount(raw.total),
    items: array(raw.items).map((i) => ({
      name: text(i?.name),
      qty: amount(i?.qty) || 1,
      price: amount(i?.price),
      category: text(i?.category) || 'OTHER',
    })),
  }
}

export function normalizeState(raw) {
  const lists = array(raw?.lists).map(normalizeList)
  if (!lists.length) lists.push(normalizeList({ id: 'list-main', name: 'Main list' }))
  return {
    lists,
    activeListId: lists.some((l) => l.id === raw?.activeListId) ? raw.activeListId : lists[0].id,
    trips: array(raw?.trips).map(normalizeTrip).filter(Boolean),
    // What each line printed on a receipt means, as the shopper named it.
    aliases: Object.fromEntries(
      Object.entries(raw?.aliases ?? {}).flatMap(([key, name]) => (text(name) ? [[key, text(name)]] : [])),
    ),
  }
}

function readJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}

export function loadAppState() {
  const saved = readJson(STORAGE_KEY)
  if (saved) return normalizeState(saved)
  // The first version kept one list under its own keys.
  let budget = ''
  try {
    budget = localStorage.getItem(LEGACY_BUDGET) || ''
  } catch {
    /* storage is blocked */
  }
  return normalizeState({ lists: [{ id: 'list-main', name: 'Main list', budget, items: readJson(LEGACY_ITEMS) }] })
}

/** Returns false when the browser refused to save. */
export function saveAppState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

/** Follow changes made in another tab. Returns a function that stops. */
export function watchOtherTabs(onChange) {
  const listener = (event) => {
    if (event.key === STORAGE_KEY && event.newValue) onChange(loadAppState())
  }
  window.addEventListener('storage', listener)
  return () => window.removeEventListener('storage', listener)
}

/** The list travels after the #, which browsers do not send to the server. */
export function shareUrl(list, base) {
  const params = new URLSearchParams({
    name: list.name,
    budget: list.budget,
    items: JSON.stringify(
      list.items.map(({ name, qty, inPantry, estimatedPrice, category, note }) => ({
        name,
        qty,
        inPantry,
        estimatedPrice,
        category,
        note,
      })),
    ),
  })
  return `${base}#${params}`
}

/** Read a shared list from a link, including the older ?items= form. */
export function readSharedList({ hash, search }) {
  for (const params of [new URLSearchParams(hash.slice(1)), new URLSearchParams(search)]) {
    if (!params.has('items')) continue
    let items
    try {
      items = JSON.parse(params.get('items'))
    } catch {
      return null
    }
    const list = normalizeList({
      name: params.get('name') || 'Shared list',
      budget: params.get('budget'),
      items: array(items).map((i) => ({ ...i, id: undefined, checkedOff: false })),
    })
    return list.items.length ? list : null
  }
  return null
}

/** Add a backup to what is already here. Nothing existing is replaced. */
export function mergeBackup(state, json) {
  const raw = JSON.parse(json)
  if (!Array.isArray(raw?.lists)) throw new Error('Not a grocery list backup')
  const backup = normalizeState(raw)
  const lists = state.lists.map((list) => {
    // Every browser starts with the same first list, so match lists by id and add what's missing.
    const saved = backup.lists.find((l) => l.id === list.id)
    const missing = saved?.items.filter((i) => !list.items.some((x) => x.id === i.id)) ?? []
    if (!missing.length) return list
    return list.items.length ? { ...list, items: [...list.items, ...missing] } : saved
  })
  const added = backup.lists.filter((l) => l.items.length && !state.lists.some((x) => x.id === l.id))
  const trips = backup.trips.filter((t) => !state.trips.some((x) => x.id === t.id))
  return {
    state: {
      ...state,
      aliases: { ...backup.aliases, ...state.aliases },
      lists: [...lists, ...added],
      trips: [...state.trips, ...trips].sort((a, b) => b.date.localeCompare(a.date)),
    },
    lists: added.length + lists.filter((l, i) => l !== state.lists[i]).length,
    trips: trips.length,
  }
}
