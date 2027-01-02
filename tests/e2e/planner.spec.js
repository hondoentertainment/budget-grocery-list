import { expect, test } from '@playwright/test'

const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString()
const trip = (n, store, prices) => ({
  id: `${store}${n}`,
  date: daysAgo(n),
  store,
  total: Object.values(prices).reduce((a, b) => a + b, 0),
  items: Object.entries(prices).map(([name, price]) => ({ name, price, qty: 1 })),
})
const open = async (page, state) => {
  await page.addInitScript((s) => {
    if (!localStorage.getItem('grocery-app-v1')) localStorage.setItem('grocery-app-v1', JSON.stringify(s))
  }, state)
  await page.goto('/')
}
const list = (...names) => [{ id: 'list-main', name: 'Main list', items: names.map((name) => ({ name })) }]

test('says which store is cheapest for this list and when a second stop pays', async ({ page }) => {
  await open(page, {
    lists: list('milk', 'steak'),
    trips: [trip(3, 'Costco', { milk: 6, steak: 12 }), trip(5, 'Aldi', { milk: 3, steak: 24 })],
  })
  const answer = page.getByTestId('plan-answer')
  await expect(answer).toHaveText('Go to Costco. A second stop would save only $3.00.')
  await page.getByLabel('Quantity of milk').fill('3')
  await expect(answer).toHaveText('Two stops save about $9.00: Costco, then Aldi.')
  await page.locator('.plan-stop summary', { hasText: 'Aldi' }).click()
  await expect(page.locator('.plan-stop li').filter({ hasText: '3 milk' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})

test('offers what is probably running low', async ({ page }) => {
  await open(page, { lists: list('tea'), trips: [22, 15, 8].map((n) => trip(n, 'Aldi', { milk: 3 })) })
  await expect(page.getByText('about every 7 days, last bought 8 days ago')).toBeVisible()
  await page.getByRole('button', { name: 'Add milk' }).click()
  await expect(page.locator('.item-name')).toHaveText(['milk', 'tea'])
  await expect(page.getByRole('heading', { name: 'Probably running low' })).toHaveCount(0)
})

test('a pasted receipt is checked, saved and remembered', async ({ page }) => {
  await open(page, { lists: list('milk', 'tea') })
  await page.getByText('Or paste the text').click()
  await page.getByLabel('Receipt text').fill('ALDI\nWHL MLK GAL 3.19\nBANANAS 1.24\nTOTAL 4.60')
  await page.getByRole('button', { name: 'Read text' }).click()
  await expect(page.getByText('The total is $0.17 more')).toBeVisible()
  await page.getByLabel('Name for WHL MLK GAL').fill('milk')
  await page.getByRole('button', { name: 'Save receipt' }).click()
  await expect(page.locator('.item-name')).toHaveText(['tea'])
  await expect(page.locator('.trips li')).toContainText('$4.60')

  await page.getByText('Or paste the text').click()
  await page.getByLabel('Receipt text').fill('ALDI\nWHL MLK GAL 3.29')
  await page.getByRole('button', { name: 'Read text' }).click()
  await expect(page.getByLabel('Name for WHL MLK GAL')).toHaveValue('milk')
})

test('reads a photo of a receipt on the device', async ({ page, browser }) => {
  test.setTimeout(90_000)
  const paper = await browser.newPage({ viewport: { width: 420, height: 520 }, deviceScaleFactor: 2 })
  await paper.setContent(`<body style="background:#777"><pre style="background:#f4f2ea;color:#222;padding:24px;font:18px monospace;transform:rotate(.6deg)">
        ALDI
   12/14/2026  16:02

WHOLE MILK          3.19
BANANAS             1.24
CHEDDAR CHEESE      2.79
EGGS LARGE          2.96

SUBTOTAL           10.18
TAX                 0.00
TOTAL              10.18
</pre>`)
  const photo = await paper.screenshot()
  await paper.close()
  const outside = []
  page.on('request', (r) => {
    const { hostname, protocol } = new URL(r.url())
    if (protocol.startsWith('http') && hostname !== 'localhost' && !hostname.startsWith('fonts.')) outside.push(r.url())
  })
  await open(page, { lists: list('milk') })
  await page.getByTestId('receipt-photo').setInputFiles({ name: 'r.png', mimeType: 'image/png', buffer: photo })
  await expect(page.locator('.receipt-line')).toHaveCount(4, { timeout: 60_000 })
  await expect(page.getByLabel('Receipt store')).toHaveValue('Aldi')
  await expect(page.getByLabel('Price for WHOLE MILK')).toHaveValue('3.19')
  await expect(page.getByLabel('Name for WHOLE MILK')).toHaveValue('milk')
  await expect(page.getByText('Lines add up to $10.18.')).toBeVisible()
  expect(outside).toEqual([])
})
