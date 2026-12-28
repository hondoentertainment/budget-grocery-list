import test from 'node:test'
import assert from 'node:assert/strict'
import handler from '../../api/gemini.js'

let next = 0

async function call({ method = 'POST', origin = 'https://list.example', body, from } = {}) {
  const res = {}
  res.status = (code) => ((res.code = code), res)
  res.json = (data) => ((res.body = data), res)
  const headers = { host: 'list.example', origin, 'x-forwarded-for': from ?? `10.0.0.${++next}` }
  await handler({ method, headers, body: body ?? { task: 'tips', input: 'milk' } }, res)
  return res
}

function stub(t, status = 200, text = '["Buy store brand"]') {
  const sent = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    sent.push({ url, ...init })
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status })
  })
  t.mock.method(console, 'error', () => {})
  return sent
}

test.beforeEach(() => {
  process.env.GEMINI_API_KEY = 'secret'
})

test('sends only its own prompt and keeps the key out of the URL', async (t) => {
  const sent = stub(t)
  const res = await call()
  assert.deepEqual(res.body, { answer: ['Buy store brand'] })
  assert.doesNotMatch(sent[0].url, /secret/)
  assert.match(sent[0].body, /Groceries: milk/)
})

test('refuses anything else before calling Gemini', async (t) => {
  const sent = stub(t)
  assert.equal((await call({ method: 'GET' })).code, 405)
  assert.equal((await call({ origin: 'https://other.example' })).code, 403)
  assert.equal((await call({ origin: undefined, body: { contents: [] } })).code, 400)
  assert.equal((await call({ body: { task: 'constructor', input: 'x' } })).code, 400)
  assert.equal((await call({ body: { task: 'tips', input: 'x'.repeat(2001) } })).code, 413)
  delete process.env.GEMINI_API_KEY
  assert.equal((await call()).code, 503)
  assert.equal(sent.length, 0)
})

test('limits one address and reports failures', async (t) => {
  stub(t)
  let last
  for (let i = 0; i < 21; i++) last = await call({ from: '203.0.113.1' })
  assert.equal(last.code, 429)
  t.mock.restoreAll()
  stub(t, 500)
  assert.equal((await call()).code, 502)
  t.mock.restoreAll()
  stub(t, 200, 'not json')
  assert.equal((await call()).code, 502)
})
