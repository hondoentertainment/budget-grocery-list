import test from 'node:test'
import assert from 'node:assert/strict'
import {
  addEntries,
  comparePrice,
  compareUnitPrices,
  finishTrip,
  getCategory,
  itemKey,
  parseEntry,
  parseIngredients,
  priceBook,
  spending,
  totals,
  tripsCsv,
} from '../../src/lib/grocery.js'
import { normalizeItem, normalizeState } from '../../src/lib/persistence.js'

const trip = (date, store, items, extra = {}) => ({
  id: date,
  date: `${date}T12:00:00.000Z`,
  store,
  listName: 'Main',
  budget: 0,
  total: items.reduce((s, [, price, qty = 1]) => s + price * qty, 0),
  items: items.map(([name, price, qty = 1]) => ({ name, price, qty, category: 'OTHER' })),
  ...extra,
})

test('puts items in the aisle a shopper would look in', () => {
  const cases = {
    'Ice cream': 'FROZEN',
    'frozen peas': 'FROZEN',
    'Bell peppers': 'PRODUCE',
    'black pepper': 'PANTRY',
    'Tomato soup': 'PANTRY',
    'canned tomatoes': 'PANTRY',
    'Orange juice': 'SNACKS',
    'potato chips': 'SNACKS',
    'peanut butter': 'PANTRY',
    Butternut: 'OTHER',
    'candles': 'OTHER',
    steak: 'MEAT',
    eggplant: 'OTHER',
    Eggs: 'DAIRY',
    strawberries: 'PRODUCE',
    tomatoes: 'PRODUCE',
    'paper towels': 'HOUSEHOLD',
  }
  for (const [name, want] of Object.entries(cases)) assert.equal(getCategory(name), want, name)
})

test('matches the same product however it is typed', () => {
  assert.equal(itemKey(' Eggs '), itemKey('egg'))
  assert.equal(itemKey('Tomatoes'), itemKey('tomato'))
  assert.equal(itemKey('Peaches'), itemKey('peach'))
  assert.notEqual(itemKey('2% milk'), itemKey('milk'))
  assert.equal(itemKey('Swiss'), 'swiss')
})

test('reads quantity, size and price from typed text', () => {
  const read = (text) => {
    const { name, qty, note, price } = parseEntry(text)
    return [name, qty, note, price]
  }
  assert.deepEqual(read('milk'), ['milk', 1, '', ''])
  assert.deepEqual(read('2 milk $3.50'), ['milk', 2, '', '3.50'])
  assert.deepEqual(read('2x milk @ $3'), ['milk', 2, '', '3'])
  assert.deepEqual(read('yogurt x4'), ['yogurt', 4, '', ''])
  assert.deepEqual(read('2% milk'), ['2% milk', 1, '', ''])
  assert.deepEqual(read('3 lbs apples'), ['apples', 1, '3 lbs', ''])
  assert.deepEqual(read('1 1/2 cups flour'), ['flour', 1, '1 1/2 cups', ''])
  assert.deepEqual(read('1½ cups of sugar'), ['sugar', 1, '1 1/2 cups', ''])
  assert.deepEqual(read('7up'), ['7up', 1, '', ''])
})

test('reads a pasted ingredient list', () => {
  const names = parseIngredients('For the sauce:\n- 1 onion, diced\n• 2 (14 oz) cans tomatoes\nSalt to taste\n\n---').map(
    (e) => [e.name, e.qty, e.note],
  )
  assert.deepEqual(names, [
    ['onion', 1, ''],
    ['tomatoes', 1, '2 cans'],
    ['Salt', 1, ''],
  ])
})

test('adds up quantities and leaves out what is at home', () => {
  const list = {
    budget: '10',
    items: [
      { name: 'a', qty: 3, estimatedPrice: '2.10', checkedOff: true },
      { name: 'b', qty: 1, estimatedPrice: '5' },
      { name: 'c', qty: 1, estimatedPrice: '99', inPantry: true },
      { name: 'd', qty: 1, estimatedPrice: '' },
    ],
  }
  const t = totals(list)
  assert.deepEqual([t.estimated, t.inCart, t.left, t.unpriced], [11.3, 6.3, -1.3, 1])
})

test('fills in the last price paid and skips repeats', () => {
  const book = priceBook([trip('2026-01-01', 'Aldi', [['Eggs', 3]]), trip('2026-02-01', 'Kroger', [['eggs', 4.25]])])
  const list = { items: [normalizeItem({ name: 'Milk' })] }
  const { added } = addEntries(list, [{ name: 'egg' }, { name: 'milk' }, { name: 'Egg' }, { name: 'Tea', price: '2' }], book)
  assert.deepEqual(
    added.map((i) => [i.name, i.estimatedPrice]),
    [
      ['egg', '4.25'],
      ['Tea', '2'],
    ],
  )
})

test('price book finds the usual price and the cheapest store now', () => {
  const record = priceBook([
    trip('2026-01-01', 'Aldi', [['Eggs', 1]]),
    trip('2026-02-01', 'Aldi', [['Eggs', 5]]),
    trip('2026-03-01', 'Kroger', [['Eggs', 4]]),
  ]).get('egg')
  assert.equal(record.last.price, 4)
  assert.equal(record.usual, 4)
  assert.deepEqual(record.stores.map((s) => s.store), ['Kroger', 'Aldi'])
  assert.equal(comparePrice({ estimatedPrice: '5' }, record).change, 25)
  assert.equal(comparePrice({ estimatedPrice: '4.1' }, record), null)
  assert.equal(comparePrice({ estimatedPrice: '' }, record), null)
})

test('finishing a trip records picked-up items and keeps the rest', () => {
  const state = normalizeState({
    lists: [
      {
        id: 'l',
        name: 'Main',
        budget: '20',
        items: [
          { name: 'Milk', qty: 2, estimatedPrice: '3', checkedOff: true },
          { name: 'Eggs' },
          { name: 'Salt', inPantry: true },
        ],
      },
    ],
    activeListId: 'l',
  })
  const date = '2026-03-01T12:00:00.000Z'
  const done = finishTrip(state, { store: ' Aldi ', date })
  assert.deepEqual(done.lists[0].items.map((i) => i.name), ['Eggs', 'Salt'])
  assert.equal(done.trips[0].total, 6)
  assert.equal(done.trips[0].store, 'Aldi')
  assert.equal(finishTrip(state, { receiptTotal: '6.42', date }).trips[0].total, 6.42)
  assert.equal(finishTrip(done, { date }), done)
})

test('spending covers six months and counts trips within budget', () => {
  const stats = spending(
    [
      trip('2026-03-10', '', [['a', 30]], { budget: 25 }),
      trip('2026-03-02', '', [['a', 10]], { budget: 25 }),
      trip('2025-12-15', '', [['a', 20]]),
      trip('2025-01-15', '', [['a', 100]]),
    ],
    new Date(2026, 2, 20),
  )
  assert.deepEqual(stats.months.map((m) => m.total), [0, 0, 20, 0, 0, 40])
  assert.equal(stats.months[0].label, 'Oct')
  assert.deepEqual([stats.thisMonth, stats.average, stats.withinBudget, stats.budgeted], [40, 40, 1, 2])
})

test('CSV cannot carry a spreadsheet formula', () => {
  const csv = tripsCsv([trip('2026-03-10', '=HYPERLINK("x")', [['a "b"', 1.5, 2]])])
  assert.match(csv, /"'=HYPERLINK\(""x""\)"/)
  assert.match(csv, /"a ""b""","2","1.5","3.00"/)
})

test('compares unit prices', () => {
  assert.equal(compareUnitPrices({ p1: '4', w1: '10', p2: '6', w2: '20' }), 'Option 2 is cheaper per unit by 25%.')
  assert.equal(compareUnitPrices({ p1: '1', w1: '2', p2: '2', w2: '4' }), 'Both cost the same per unit.')
  assert.equal(compareUnitPrices({ p1: '1', w1: '0', p2: '2', w2: '4' }), null)
})
