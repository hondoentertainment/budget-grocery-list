import { filterItems, itemKey } from './grocery.js'
import { LIST_FILTER } from '../constants.js'

const cents = (value) => Math.round(value * 100) / 100
const DAY = 86400000

/**
 * What the list would cost at each store, from the latest price paid there.
 * An item never bought at a store counts at its usual price and is reported as
 * a guess, so a store doesn't look cheap only because little is known about it.
 */
export function shopPlan(items, book, minSaving = 5) {
  const wanted = filterItems(items, LIST_FILTER.TO_BUY).map((item) => ({ item, record: book.get(itemKey(item.name)) }))
  const known = wanted.filter((w) => w.record)
  const names = new Map()
  for (const { record } of known) for (const s of record.stores) names.set(s.store.toLowerCase(), s.store)
  if (names.size < 2) return null

  const priceAt = ({ item, record }, store) => {
    const entry = record.stores.find((s) => s.store.toLowerCase() === store)
    return { name: item.name, qty: item.qty, price: entry?.price ?? record.usual, guess: !entry, date: entry?.date }
  }
  const stop = (store, lines) => ({
    store: names.get(store),
    lines,
    total: cents(lines.reduce((sum, l) => sum + l.price * l.qty, 0)),
    guesses: lines.filter((l) => l.guess).length,
  })
  const keys = [...names.keys()]
  const single = keys
    .map((store) => stop(store, known.map((w) => priceAt(w, store))))
    .sort((a, b) => a.total - b.total || a.guesses - b.guesses)

  // Two stops. Only prices really paid can move an item to the second store.
  let split = null
  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      const lines = { [keys[i]]: [], [keys[j]]: [] }
      for (const w of known) {
        const [a, b] = [priceAt(w, keys[i]), priceAt(w, keys[j])]
        const toB = a.guess === b.guess ? b.price < a.price : a.guess
        lines[toB ? keys[j] : keys[i]].push(toB ? b : a)
      }
      const stops = [stop(keys[i], lines[keys[i]]), stop(keys[j], lines[keys[j]])]
      if (stops.some((s) => !s.lines.length)) continue
      const total = cents(stops[0].total + stops[1].total)
      if (!split || total < split.total) split = { stops: stops.sort((a, b) => b.total - a.total), total }
    }
  }
  const saving = split ? cents(single[0].total - split.total) : 0
  return {
    single,
    split: split && saving > 0 ? { ...split, saving, worthIt: saving >= minSaving } : null,
    unknown: wanted.filter((w) => !w.record).map((w) => w.item.name),
  }
}

export function planText(plan) {
  const stops = plan.split?.worthIt ? plan.split.stops : [plan.single[0]]
  return stops
    .map((s) => [`${s.store} (about $${s.total.toFixed(2)})`, ...s.lines.map((l) => `- ${l.qty > 1 ? `${l.qty} ` : ''}${l.name}`)].join('\n'))
    .concat(plan.unknown.length ? [['No price yet', ...plan.unknown.map((n) => `- ${n}`)].join('\n')] : [])
    .join('\n\n')
}

/** Things bought at a steady pace that are about due, most overdue first. */
export function runningLow(trips, items, now = new Date()) {
  const have = new Set(items.map((i) => itemKey(i.name)))
  const bought = new Map()
  for (const trip of trips) {
    const day = Math.floor(Date.parse(trip.date) / DAY)
    for (const { name } of trip.items) {
      const key = itemKey(name)
      if (!key || have.has(key)) continue
      if (!bought.has(key)) bought.set(key, { name, days: new Set() })
      bought.get(key).days.add(day)
    }
  }
  const today = Math.floor(now.getTime() / DAY)
  const due = []
  for (const { name, days } of bought.values()) {
    if (days.size < 3) continue
    const sorted = [...days].sort((a, b) => a - b)
    const gaps = sorted.slice(1).map((d, i) => d - sorted[i]).sort((a, b) => a - b)
    const every = gaps[gaps.length >> 1]
    const since = today - sorted.at(-1)
    // Long past due means they stopped buying it, not that they ran out.
    if (since >= every * 0.9 && since <= every * 3 + 7) due.push({ name, every, since })
  }
  return due.sort((a, b) => b.since / b.every - a.since / a.every)
}
