import { expect, test } from '@playwright/test'
import { API_BASE_URL, apiLogin, auth, creds, getLocations, uiLogin, uiLoginAndWaitForMap, uniqueId } from './helpers'

test('auditor is read-only in the UI and the API rejects stock operations', async ({ page, request }) => {
  await uiLoginAndWaitForMap(page, 'auditor')
  await expect(page.getByTestId('load-button')).toHaveCount(0)
  await expect(page.getByTestId('nav-users')).toHaveCount(0)
  await expect(page.getByTestId('legend')).toContainText('Free')
  await expect(page.getByTestId('cell-A1')).toHaveAttribute('data-state', 'transfer')

  // Selecting an occupied location shows details without an Unload action.
  const occupied = page.locator('[data-state="occupied"]').first()
  if (await occupied.count()) {
    await occupied.click()
    await expect(page.getByTestId('pallet-details')).toBeVisible()
    await expect(page.getByTestId('unload-button')).toHaveCount(0)
    await page.keyboard.press('Escape')
  }

  await page.goto('/users')
  await expect(page.getByTestId('forbidden')).toBeVisible()

  // Backend enforcement, independent of the UI
  const token = await apiLogin(request, 'auditor')
  const tag = uniqueId()
  const load = await request.post(`${API_BASE_URL}/api/operations/load/`, {
    headers: auth(token),
    data: { pallet_number: `X-${tag}`, barcode: `BC${tag}`, item_name: 'x', quantity: 1, location: 'E5' },
  })
  expect(load.status()).toBe(403)
  const unload = await request.post(`${API_BASE_URL}/api/operations/unload/`, {
    headers: auth(token),
    data: { location: 'B2' },
  })
  expect(unload.status()).toBe(403)
  expect((await request.get(`${API_BASE_URL}/api/users/`, { headers: auth(token) })).status()).toBe(403)
})

test('auditor dashboard counts match live warehouse state and show 7 days of history', async ({ page, request }) => {
  const token = await apiLogin(request, 'auditor')
  const storage = (await getLocations(request, token)).filter((l) => !l.is_transfer_point)
  const occupied = storage.filter((l) => l.pallet).length

  await uiLoginAndWaitForMap(page, 'auditor')
  await page.getByTestId('nav-dashboard').click()
  await expect(page.getByTestId('stat-occupied')).toHaveText(String(occupied))
  await expect(page.getByTestId('stat-free')).toHaveText(String(storage.length - occupied))
  await expect(page.getByTestId('history-chart')).toBeVisible()
  await expect(page.getByTestId('history-definition')).toContainText('end of day')

  const res = await request.get(`${API_BASE_URL}/api/dashboard/`, { headers: auth(token) })
  const body = await res.json()
  expect(body.history).toHaveLength(7)
  expect(body.history.at(-1)).toMatchObject({ is_live: true, occupied: body.occupied })
  for (const day of body.history) expect(day.occupied + day.free).toBe(24)
})

test('technician cannot open the dashboard or user administration', async ({ page, request }) => {
  await uiLoginAndWaitForMap(page, 'technician')
  await expect(page.getByTestId('nav-dashboard')).toHaveCount(0)
  await page.goto('/dashboard')
  await expect(page.getByTestId('forbidden')).toBeVisible()

  const token = await apiLogin(request, 'technician')
  expect((await request.get(`${API_BASE_URL}/api/dashboard/`, { headers: auth(token) })).status()).toBe(403)
  expect((await request.get(`${API_BASE_URL}/api/users/`, { headers: auth(token) })).status()).toBe(403)
})

test('admin creates a technician, who can log in until the admin removes access', async ({ page, browser, request }) => {
  const newUser = { username: `e2e_tech_${uniqueId().toLowerCase()}`, password: `E2e-Pass-${uniqueId()}!` }

  await uiLoginAndWaitForMap(page, 'admin')
  await page.getByTestId('nav-users').click()
  await page.getByTestId('create-user-button').click()
  await page.getByTestId('new-username').fill(newUser.username)
  await page.getByTestId('new-password').fill(newUser.password)
  await page.getByTestId('create-user-submit').click()
  await expect(page.getByTestId('toast')).toContainText(`User ${newUser.username} created as technician`)
  await expect(page.getByTestId(`user-status-${newUser.username}`)).toHaveText('Active')

  // The new user can log in in a separate session and gets technician capabilities.
  const ctx = await browser.newContext()
  const userPage = await ctx.newPage()
  await uiLogin(userPage, newUser)
  await expect(userPage.getByTestId('current-role')).toHaveText('technician')
  await expect(userPage.getByTestId('load-button')).toBeVisible()

  // Admin removes access: the live session is signed out and new logins fail.
  await page.getByTestId(`toggle-access-${newUser.username}`).click()
  await expect(page.getByTestId(`user-status-${newUser.username}`)).toHaveText('Removed')
  await expect(userPage).toHaveURL(/\/login$/, { timeout: 10_000 })
  await uiLogin(userPage, newUser)
  await expect(userPage.getByTestId('login-error')).toContainText('Invalid username or password')
  await ctx.close()

  // Admin accounts cannot be created through the API (only auditor/technician roles are assignable).
  const adminToken = await apiLogin(request, 'admin')
  const res = await request.post(`${API_BASE_URL}/api/users/`, {
    headers: auth(adminToken),
    data: { username: `e2e_admin_${uniqueId().toLowerCase()}`, password: newUser.password, role: 'admin' },
  })
  expect(res.status()).toBe(400)
})

test('invalid credentials show an error and do not log in', async ({ page }) => {
  await uiLogin(page, { username: creds('technician').username, password: 'definitely-wrong-password' })
  await expect(page.getByTestId('login-error')).toContainText('Invalid username or password')
  await expect(page).toHaveURL(/\/login$/)
})
