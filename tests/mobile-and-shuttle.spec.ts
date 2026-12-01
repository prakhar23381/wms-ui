import { expect, test } from '@playwright/test'
import { API_BASE_URL, apiLogin, auth, uiLoginAndWaitForMap } from './helpers'

test('shuttle page shows identifier, status and battery from the database', async ({ page, request }) => {
  const token = await apiLogin(request, 'auditor')
  const shuttle = await (await request.get(`${API_BASE_URL}/api/shuttle/`, { headers: auth(token) })).json()

  await uiLoginAndWaitForMap(page, 'auditor')
  await page.getByTestId('nav-shuttle').click()
  await expect(page.getByTestId('shuttle-identifier')).toHaveText(shuttle.identifier)
  await expect(page.getByTestId('shuttle-status')).toHaveText(shuttle.status)
  await expect(page.getByTestId('shuttle-battery')).toHaveText(`${shuttle.battery_percent}%`)
})

test('@mobile map is fully usable on a phone-sized screen', async ({ page }) => {
  await uiLoginAndWaitForMap(page, 'technician')
  for (const code of ['A1', 'E1', 'A5', 'E5']) {
    const cell = page.getByTestId(`cell-${code}`)
    await cell.scrollIntoViewIfNeeded()
    await expect(cell).toBeVisible()
  }
  await expect(page.locator('[data-testid^="cell-"][data-state]')).toHaveCount(25)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
  await expect(page.getByTestId('load-button')).toBeVisible()
  await expect(page.getByTestId('legend')).toBeVisible()
})
