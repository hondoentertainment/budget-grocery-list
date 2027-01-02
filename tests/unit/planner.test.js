import test from 'node:test'
import assert from 'node:assert/strict'
import { priceBook } from '../../src/lib/grocery.js'
import { planText, runningLow, shopPlan } from '../../src/lib/planner.js'
import { matchName, parseReceipt, saveReceipt } from '../../src/lib/receipt.js'
import { mergeBackup, normalizeItem, normalizeState } from '../../src/lib/persistence.js'

const trip = (date, store, items) => ({
  id: date + store,
  date: `${date}T12:00:00.000Z`,
  store,
  budget: 0,
  total: 0,
  items: items.map(([name, price]) => ({ name, price, qty: 1 })),
})
const list = (...names) => names.map((name) => normalizeItem({ name }))

test('sends each item to the cheaper store when a second stop pays off', () => {
  const book = priceBook([
    trip('2026-01-01', 'Aldi', [['milk', 3], ['steak', 20], ['rice', 2]]),
    trip('2026-01-02', 'Costco', [['milk', 5], ['steak', 12], ['rice', 2.5]]),
  ])
  const plan = shopPlan(list('milk', 'steak', 'rice', 'saffron'), book)
  assert.deepEqual(plan.single.map((s) => [s.store, s.total]), [['Costco', 19.5], ['Aldi', 25]])
  assert.equal(plan.split.saving, 2.5)
  assert.equal(plan.split.worthIt, false)
  assert.deepEqual(plan.unknown, ['saffron'])
  assert.match(planText(plan), /^Costco \(about \$19\.50\)[\s\S]*No price yet\n- saffron$/)
  const eager = shopPlan(list('milk', 'steak', 'rice'), book, 2)
  assert.deepEqual(eager.split.stops.map((s) => [s.store, s.lines.map((l) => l.name)]), [
    ['Costco', ['steak']],
    ['Aldi', ['milk', 'rice']],
  ])
})

test('a store with few known prices does not win by default', () => {
  const book = priceBook([
    trip('2026-01-01', 'Aldi', [['milk', 3], ['steak', 12]]),
    trip('2026-01-02', 'Corner shop', [['milk', 4]]),
  ])
  const plan = shopPlan(list('milk', 'steak'), book)
  assert.equal(plan.single[0].store, 'Aldi')
  assert.equal(plan.single[1].guesses, 1)
  assert.equal(plan.single[1].total, 16)
  assert.equal(shopPlan(list('milk'), priceBook([trip('2026-01-01', 'Aldi', [['milk', 3]])])), null)
})

test('the same store typed in another case is one store', () => {
  const book = priceBook([trip('2026-01-01', 'ALDI', [['milk', 3]]), trip('2026-01-02', 'Aldi', [['milk', 4]])])
  assert.equal(shopPlan(list('milk'), book), null)
})

test('notices what is due, and forgets what is no longer bought', () => {
  const trips = ['2026-01-01', '2026-01-08', '2026-01-15'].map((d) => trip(d, 'Aldi', [['milk', 3], ['eggs', 3]]))
  trips.push(trip('2026-01-02', 'Aldi', [['turkey', 30]]))
  const at = (day, items = []) => runningLow(trips, items, new Date(`${day}T12:00:00Z`)).map((d) => d.name)
  assert.deepEqual(at('2026-01-18'), [])
  assert.deepEqual(at('2026-01-22'), ['milk', 'eggs'])
  assert.deepEqual(at('2026-01-22', list('Milk')), ['eggs'])
  assert.deepEqual(at('2026-06-01'), [])
})

const RECEIPT = `WALMART SUPERCENTER
ST# 02341 OP# 009 TE# 12
12/14/2026 16:02
GV WHL MILK GAL 007874235186 F 3.48 N
BANANAS 000000004011 F
2.10 lb @ 0.59 /lb 1.24 N
YOGURT PLAIN
4 @ 1.25 5.00 N
CHEDDAR 8OZ 4.00 N
COUPON -1.00
EGGS LARGE $2.96
SUBTOTAL 15.68
TAX 1 0.00
TOTAL 15.68
VISA TEND 15.68
CHANGE DUE 0.00`

test('reads a receipt with counts, weights and a coupon', () => {
  const r = parseReceipt(RECEIPT)
  assert.deepEqual([r.store, r.date, r.total], ['Walmart Supercenter', '2026-12-14', 15.68])
  assert.deepEqual(
    r.items.map((i) => [i.raw, i.qty, i.price]),
    [
      ['GV WHL MILK GAL', 1, 3.48],
      ['BANANAS', 1, 1.24],
      ['YOGURT PLAIN', 4, 1.25],
      ['CHEDDAR 8OZ', 1, 3],
      ['EGGS LARGE', 1, 2.96],
    ],
  )
})

test('pairs names and prices that were copied as two columns', () => {
  const r = parseReceipt('Aldi\nMilk\nBread\n3.19\n1.45\nTotal 4.64')
  assert.deepEqual(r.items.map((i) => [i.raw, i.price]), [['Milk', 3.19], ['Bread', 1.45]])
  assert.deepEqual(parseReceipt('Aldi\nMilk\nBread\nTotal\n3.19\n1.45\n4.64').items.length, 2)
  assert.deepEqual(parseReceipt('hello').items, [])
  assert.deepEqual(parseReceipt('').items, [])
})

test('recognises lines, and never takes chocolate milk for chocolate', () => {
  assert.equal(matchName('GV WHL MILK GAL', {}, ['milk', 'eggs']).name, 'milk')
  assert.equal(matchName('MILK CHOCOLATE', {}, ['milk']).sure, false)
  assert.equal(matchName('PNT BTR', { 'pnt btr': 'peanut butter' }, []).name, 'peanut butter')
})

test('saving a receipt logs the trip, clears the list and learns names', () => {
  const state = normalizeState({ lists: [{ id: 'a', name: 'Main', items: [{ name: 'Milk' }, { name: 'tea' }] }] })
  const next = saveReceipt(state, {
    store: ' Aldi ',
    date: '2026-12-14',
    total: 0,
    items: [{ raw: 'WHL MLK', name: 'milk', qty: 2, price: 3 }],
  })
  assert.deepEqual(next.lists[0].items.map((i) => i.name), ['tea'])
  assert.deepEqual([next.trips[0].store, next.trips[0].total, next.trips[0].date.slice(0, 10)], ['Aldi', 6, '2026-12-14'])
  assert.deepEqual(next.aliases, { 'whl mlk': 'milk' })
  assert.deepEqual(normalizeState(next).aliases, next.aliases)
  assert.deepEqual(mergeBackup(state, JSON.stringify(next)).state.aliases, next.aliases)
  assert.equal(saveReceipt(state, { store: '', items: [] }), state)
})
