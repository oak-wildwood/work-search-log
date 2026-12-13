import { expect, test } from '@playwright/test'

test('the log loads without errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })

  // Relative, so it stays under the base path in baseURL.
  await page.goto('./')

  await expect(page.getByRole('heading', { level: 1, name: 'Work Search Log' })).toBeVisible()
  await expect(page.locator('main')).toBeVisible()

  expect(errors).toEqual([])
})
