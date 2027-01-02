import { getCategory, itemKey } from './grocery.js'
import { newId } from './persistence.js'

const PRICE = /^(.*?)(-)?\s*\$?\s*(\d{1,4}[.,]\s?\d{2})\s*(-)?\s*(?:[A-Z]{1,2}|[*#])?$/i
const TOTAL = /^(?:grand |order |your )?total(?: due| sale)?\b/i
const AFTER_ITEMS = /^(?:sub ?-?total|tax\b|.*\btax\b|balance|amount|change|cash|visa|mastercard|debit|credit|card|tend|payment|you saved|total savings|total number|items? sold|points|rounding)/i
const DISCOUNT = /\b(?:coupon|cpn|discount|savings?|promo|sale price|member|reward|you save|off)\b/i
const COUNT = /(\d{1,2})\s*(?:@|x)\s*\$?\s*(\d{1,4}[.,]\d{2})(?:\s*(?:ea|each))?\s*$/i
const WEIGHT = /\d+(?:[.,]\d+)?\s*(?:lbs?|kg|oz)\b.*(?:@|\/)/i
const NOISE = /^(?:tel|phone|st#|store|cashier|register|manager|member|thank|www|open|op#|te#|tr#|date|time|welcome|save money|ref|auth|approval)\b/i

const number = (text) => Number(text.replace(/\s/g, '').replace(',', '.'))
const tidy = (label) =>
  label
    .replace(/\b\d{5,}\w*(?:\s+[A-Z]\b)?/g, ' ')
    .replace(/[|_~=*#"“”]+/g, ' ')
    .replace(/\s\$?\s*$/, '')
    .replace(/^\W+|[\s\-.:,]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
const hasWord = (text) => /\p{L}{2}/u.test(text)
const titleCase = (text) => text.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (c) => c.toUpperCase())

function readDate(text) {
  const m = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})\b/)
  const iso = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/)
  const [y, mo, d] = iso ? iso.slice(1).map(Number) : m ? [Number(m[3]) + (m[3].length === 2 ? 2000 : 0), Number(m[1]), Number(m[2])] : []
  const date = new Date(y, mo - 1, d)
  if (date.getMonth() !== mo - 1 || date.getDate() !== d) return ''
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/** Read receipt text into a store, date, total and item lines (price is for one). */
export function parseReceipt(text) {
  const rows = String(text)
    .split(/\n/)
    .map((l) => l.replace(/\t/g, ' ').trim())
    .filter(Boolean)
  const items = []
  const names = []
  const bare = []
  let labelled = 0
  let pending = ''
  let total = 0
  let done = false
  let store = ''

  for (const row of rows) {
    const priced = row.match(PRICE)
    const label = tidy(priced ? priced[1] : row)
    if (!store && !priced && hasWord(label) && !/^(?:welcome|thank)/i.test(label)) {
      store = titleCase(label).slice(0, 80)
      continue
    }
    if (priced && !label && !priced[2] && !priced[4]) bare.push(number(priced[3]))
    if (TOTAL.test(label) && !/sav/i.test(label)) {
      if (priced) total = Math.max(total, number(priced[3]))
      done = true
      continue
    }
    if (AFTER_ITEMS.test(label)) {
      if (items.length) done = true
      continue
    }
    if (done) continue
    if (!priced) {
      pending = hasWord(label) && !NOISE.test(label) && !readDate(row) ? label : ''
      if (pending) names.push(pending)
      continue
    }
    const value = number(priced[3])
    const last = items.at(-1)
    if (priced[2] || priced[4] || (DISCOUNT.test(label) && last)) {
      if (last) last.lineTotal = Math.max(0, last.lineTotal - value)
      continue
    }
    if (!label && !pending) continue
    if (label) labelled++
    const count = priced[1].match(COUNT)
    const detail = WEIGHT.test(priced[1]) || (count && !hasWord(tidy(priced[1].replace(COUNT, ''))))
    if (detail) {
      // A line such as "2 @ 3.50  7.00" belongs to the name above it.
      if (pending) items.push({ raw: pending, qty: count ? Number(count[1]) : 1, lineTotal: value })
      else if (last && count && Math.abs(last.lineTotal - value) < 0.01) last.qty = Number(count[1])
      pending = ''
      continue
    }
    const raw = hasWord(label) ? tidy(priced[1].replace(COUNT, '')) : pending
    pending = ''
    if (hasWord(raw)) items.push({ raw, qty: count ? Number(count[1]) : 1, lineTotal: value })
  }

  // Text copied from a photo sometimes lists every name first, then every price.
  if (!labelled && names.length > 1 && bare.length >= names.length) {
    items.length = 0
    names.forEach((raw, i) => items.push({ raw, qty: 1, lineTotal: bare[i] }))
  }
  return {
    store,
    date: rows.map(readDate).find(Boolean) ?? '',
    total,
    items: items
      .filter((i) => i.lineTotal > 0)
      .map((i) => ({ raw: i.raw, qty: Math.max(1, i.qty), price: Math.round((i.lineTotal / Math.max(1, i.qty)) * 100) / 100 })),
  }
}

const SIZE = /\b\d*(?:\.\d+)?\s*(?:gal|gallon|oz|lbs?|ct|pk|pack|ea|kg|ml|ltr?|qt|pt)\b/gi

/** The shopper's own name for a receipt line: learned before, or the listed item it ends with. */
export function matchName(raw, aliases, known) {
  const learned = aliases[itemKey(raw)]
  if (learned) return { name: learned, sure: true }
  const key = ` ${itemKey(raw.replace(SIZE, ' '))}`
  const found = known
    .map((name) => ({ name, key: itemKey(name) }))
    .filter((k) => k.key && key.endsWith(` ${k.key}`))
    .sort((a, b) => b.key.length - a.key.length)[0]
  return found ? { name: found.name, sure: true } : { name: raw.toLowerCase(), sure: false }
}

/** Save a checked receipt as a trip, learn its names, and take what was bought off the list. */
export function saveReceipt(state, { store, date, total, items }, now = new Date()) {
  const lines = items.filter((i) => i.name.trim() && i.price > 0)
  if (!lines.length) return state
  const list = state.lists.find((l) => l.id === state.activeListId)
  const bought = new Set(lines.map((i) => itemKey(i.name)))
  const aliases = { ...state.aliases }
  for (const { raw, name } of lines) {
    if (raw && itemKey(raw) !== itemKey(name)) aliases[itemKey(raw)] = name.trim()
  }
  const added = Math.round(lines.reduce((sum, i) => sum + i.price * i.qty, 0) * 100) / 100
  const when = date ? new Date(`${date}T12:00:00`) : now
  const trip = {
    id: newId(),
    date: (Number.isNaN(when.getTime()) ? now : when).toISOString(),
    store: store.trim(),
    listName: list.name,
    budget: parseFloat(list.budget) || 0,
    total: total > 0 ? total : added,
    items: lines.map(({ name, qty, price }) => ({ name: name.trim(), qty, price, category: getCategory(name) })),
  }
  return {
    ...state,
    aliases,
    trips: [trip, ...state.trips].sort((a, b) => b.date.localeCompare(a.date)),
    lists: state.lists.map((l) =>
      l.id === list.id ? { ...l, items: l.items.filter((i) => i.inPantry || !bought.has(itemKey(i.name))) } : l,
    ),
  }
}
