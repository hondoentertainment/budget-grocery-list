import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeBackup, normalizeState, readSharedList, shareUrl } from '../../src/lib/persistence.js'

const list = normalizeState({
  lists: [{ id: 'a', name: 'Tom & Jo', budget: '40', items: [{ name: 'Mac & cheese #2', qty: 3, checkedOff: true }] }],
}).lists[0]

test('a shared link carries the list after the # and comes back as a new list', () => {
  const url = new URL(shareUrl(list, 'https://example.com/'))
  assert.equal(url.search, '')
  const copy = readSharedList(url)
  assert.equal(copy.name, 'Tom & Jo')
  assert.equal(copy.budget, '40')
  assert.deepEqual([copy.items[0].name, copy.items[0].qty, copy.items[0].checkedOff], ['Mac & cheese #2', 3, false])
  assert.notEqual(copy.id, list.id)
})

test('older links still open and broken ones are ignored', () => {
  const read = (search) => readSharedList({ hash: '', search })
  const items = encodeURIComponent('[{"name":"Milk"}]')
  assert.equal(read(`?items=${items}&budget=20`).items[0].name, 'Milk')
  assert.equal(read('?items=%7Bnope'), null)
  assert.equal(read('?items=5'), null)
  assert.equal(read(''), null)
})

test('repairs damaged saved data instead of crashing', () => {
  const state = normalizeState({
    lists: [{ items: [null, { name: 'Milk', qty: -4, note: { a: 1 } }] }],
    activeListId: 'gone',
    trips: [null, { date: 'nope' }, { date: '2026-01-01', total: 'x', items: [{ name: 'Tea', price: '2' }] }],
  })
  assert.equal(state.activeListId, state.lists[0].id)
  assert.deepEqual(state.lists[0].items.map((i) => [i.name, i.qty, i.note]), [['Milk', 1, '']])
  assert.equal(state.trips.length, 1)
  assert.equal(state.trips[0].items[0].price, 2)
  assert.equal(normalizeState(null).lists.length, 1)
})

test('restoring a backup adds to what is here, once', () => {
  const backup = JSON.stringify({ lists: [list], trips: [{ id: 't', date: '2026-01-01', total: 5 }] })
  const first = mergeBackup(normalizeState(null), backup)
  assert.deepEqual([first.lists, first.trips, first.state.lists.length], [1, 1, 2])
  const second = mergeBackup(first.state, backup)
  assert.deepEqual([second.lists, second.trips], [0, 0])
  const main = JSON.stringify({ lists: [{ ...list, id: 'list-main' }] })
  assert.equal(mergeBackup(normalizeState(null), main).state.lists[0].name, 'Tom & Jo')
  assert.throws(() => mergeBackup(first.state, '[]'))
})
