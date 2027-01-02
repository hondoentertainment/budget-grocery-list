import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

const add = async (page, text) => {
  await page.getByLabel('Add items', { exact: true }).fill(text)
  await page.getByLabel('Add items', { exact: true }).press('Enter')
  await expect(page.getByLabel('Add items', { exact: true })).toHaveValue('')
}

test('totals the list against the budget', async ({ page }) => {
  await page.getByLabel('Budget in dollars').fill('10')
  await add(page, '2 milk $3.50, bread $2')
  await expect(page.getByTestId('estimated')).toHaveText('$9.00')
  await expect(page.getByText('$1.00 left')).toBeVisible()
  await page.getByLabel('Quantity of milk').fill('3')
  await expect(page.getByText('Over budget by $2.50')).toBeVisible()
  await page.getByRole('button', { name: 'Have milk at home' }).click()
  await expect(page.getByTestId('estimated')).toHaveText('$2.00')
})

test('remembers prices from a finished trip', async ({ page }) => {
  await add(page, 'eggs $4, tea $3')
  await page.getByLabel('Picked up eggs').check()
  await expect(page.getByTestId('in-cart')).toHaveText('$4.00')
  await page.getByLabel('Store', { exact: true }).fill('Aldi')
  await page.getByRole('button', { name: 'Finish trip' }).click()
  await expect(page.locator('.item-row')).toHaveCount(1)
  await expect(page.locator('.trips li')).toContainText('$4.00')

  await page.reload()
  await add(page, 'Eggs')
  await expect(page.getByLabel('Price of Eggs')).toHaveValue('4')
  await expect(page.getByText('Last paid $4.00 at Aldi')).toBeVisible()
  await page.getByLabel('Price of Eggs').fill('5')
  await expect(page.getByText('25% above your usual $4.00')).toBeVisible()
})

test('pastes a recipe and undoes a removal', async ({ page }) => {
  await page.getByRole('button', { name: 'Paste a recipe' }).click()
  await page.getByLabel('Paste the ingredients').fill('2 cups flour\n1 onion, diced')
  await page.getByRole('button', { name: 'Add ingredients' }).click()
  await expect(page.locator('.item-name')).toHaveText(['onion', 'flour'])
  await expect(page.getByLabel('Note for flour')).toHaveValue('2 cups')
  await page.getByRole('button', { name: 'Remove flour' }).click()
  await expect(page.locator('.item-row')).toHaveCount(1)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.locator('.item-row')).toHaveCount(2)
})

test('creates, renames and deletes lists', async ({ page }) => {
  await page.getByRole('button', { name: '+ New list' }).click()
  await page.getByLabel('New list name').fill('Party')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Rename' }).click()
  await page.getByLabel('List name').fill('BBQ')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('.list-tab.active')).toContainText('BBQ')
  await page.getByRole('button', { name: 'Delete list' }).click()
  await expect(page.locator('.list-tab.active')).toContainText('Main list')
})

test('a shared link opens as its own list and leaves yours alone', async ({ page }) => {
  await add(page, 'milk')
  const items = encodeURIComponent('[{"name":"Charcoal","estimatedPrice":"9"}]')
  await page.goto('about:blank')
  await page.goto(`/?items=${items}&budget=20`)
  await expect(page.locator('.item-name')).toHaveText(['Charcoal'])
  await expect(page).toHaveURL(/\/$/)
  await page.reload()
  await expect(page.locator('.list-tab')).toHaveCount(3)
  await page.getByRole('button', { name: /Main list/ }).click()
  await expect(page.locator('.item-name')).toHaveText(['milk'])
})

test('backs up and restores', async ({ page }) => {
  await add(page, 'milk $3')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Back up everything' }).click()
  const path = await (await downloading).path()
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(page.locator('.item-row')).toHaveCount(0)
  await page.locator('input[accept*=json]').setInputFiles({
    name: 'grocery-backup.json',
    mimeType: 'application/json',
    buffer: (await import('node:fs')).readFileSync(path),
  })
  await expect(page.locator('.item-name')).toHaveText(['milk'])
})

test('hides AI when it is not set up and fits the screen', async ({ page }) => {
  await add(page, 'milk $3, extra long organic free range pasture raised brown eggs')
  await expect(page.getByRole('heading', { name: 'Ask AI' })).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})
