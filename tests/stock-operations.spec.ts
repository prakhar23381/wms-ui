import { expect, test } from '@playwright/test'
import {
  API_BASE_URL,
  apiLoad,
  apiLogin,
  apiUnloadIfOccupied,
  auth,
  freeLocations,
  getLocations,
  uiLoginAndWaitForMap,
  uniqueId,
} from './helpers'

test.describe('Technician stock operations', () => {
  let techToken: string
  const touched: string[] = []

  test.beforeAll(async ({ request }) => {
    techToken = await apiLogin(request, 'technician')
  })

  test.afterAll(async ({ request }) => {
    for (const code of touched) await apiUnloadIfOccupied(request, techToken, code)
  })

  test('load a pallet through the dialog, inspect it, then unload it to A1', async ({ page, request }) => {
    const [target] = await freeLocations(request, techToken)
    touched.push(target)
    const tag = uniqueId()
    const pallet = { number: `E2E-${tag}`, barcode: `BC${tag}`, item: `Widgets ${tag}`, qty: '42' }

    await uiLoginAndWaitForMap(page, 'technician')
    const cell = page.getByTestId(`cell-${target}`)
    await expect(cell).toHaveAttribute('data-state', 'free')
    await expect(page.getByTestId(`cell-${target}-label`)).toContainText('Free')

    // Load via the dialog
    await page.getByTestId('load-button').click()
    await page.getByTestId('load-pallet-number').fill(pallet.number)
    await page.getByTestId('load-barcode').fill(pallet.barcode)
    await page.getByTestId('load-item-name').fill(pallet.item)
    await page.getByTestId('load-quantity').fill(pallet.qty)
    await page.getByTestId('load-location').click()
    await page.getByTestId(`load-location-option-${target}`).click()
    await page.getByTestId('load-submit').click()

    await expect(page.getByTestId('toast')).toContainText(`Pallet ${pallet.number} loaded to ${target}`)
    await expect(cell).toHaveAttribute('data-state', 'occupied')
    await expect(page.getByTestId(`cell-${target}-label`)).toContainText('Occupied')
    await expect(cell).toContainText(pallet.number)

    // Backend state agrees with the UI
    const loc = (await getLocations(request, techToken)).find((l) => l.code === target)!
    expect(loc.pallet?.pallet_number).toBe(pallet.number)

    // Details panel shows exactly what was entered
    await cell.click()
    const details = page.getByTestId('pallet-details')
    await expect(details).toBeVisible()
    await expect(details.getByTestId('detail-pallet-number')).toHaveText(pallet.number)
    await expect(details.getByTestId('detail-barcode')).toHaveText(pallet.barcode)
    await expect(details.getByTestId('detail-item-product')).toHaveText(pallet.item)
    await expect(details.getByTestId('detail-quantity')).toHaveText(pallet.qty)

    // Unload with confirmation
    await page.getByTestId('unload-button').click()
    await page.getByTestId('unload-confirm').click()
    await expect(page.getByTestId('toast')).toContainText(`unloaded from ${target} to A1`)
    await expect(cell).toHaveAttribute('data-state', 'free')
    await expect(cell).not.toContainText(pallet.number)

    const after = (await getLocations(request, techToken)).find((l) => l.code === target)!
    expect(after.pallet).toBeNull()
  })

  test('loading into an occupied location is rejected and existing stock is unchanged', async ({ page, request }) => {
    const [target] = await freeLocations(request, techToken)
    touched.push(target)
    const existing = await apiLoad(request, techToken, target)

    await uiLoginAndWaitForMap(page, 'technician')
    await expect(page.getByTestId(`cell-${target}`)).toHaveAttribute('data-state', 'occupied')

    // UI only offers free locations, so the conflict is exercised directly against the API...
    const tag = uniqueId()
    const res = await request.post(`${API_BASE_URL}/api/operations/load/`, {
      headers: auth(techToken),
      data: { pallet_number: `E2E-${tag}`, barcode: `BC${tag}`, item_name: 'Other', quantity: 1, location: target },
    })
    expect(res.status()).toBe(409)
    expect((await res.json()).code).toBe('location_occupied')

    // ...and a duplicate in-stock pallet number is rejected through the dialog with a visible error.
    const [other] = await freeLocations(request, techToken)
    await page.getByTestId('load-button').click()
    await page.getByTestId('load-pallet-number').fill(existing.pallet_number)
    await page.getByTestId('load-barcode').fill(`BC${tag}X`)
    await page.getByTestId('load-item-name').fill('Duplicate attempt')
    await page.getByTestId('load-quantity').fill('3')
    await page.getByTestId('load-location').click()
    await page.getByTestId(`load-location-option-${other}`).click()
    await page.getByTestId('load-submit').click()
    await expect(page.getByTestId('load-error')).toContainText(`Pallet ${existing.pallet_number} is already in stock`)
    await page.keyboard.press('Escape')

    // Nothing changed: original pallet still in place, the other location still free.
    const locs = await getLocations(request, techToken)
    expect(locs.find((l) => l.code === target)!.pallet?.pallet_number).toBe(existing.pallet_number)
    expect(locs.find((l) => l.code === other)!.pallet).toBeNull()
  })

  test('client-side validation blocks invalid input and A1 is never offered as a destination', async ({ page }) => {
    await uiLoginAndWaitForMap(page, 'technician')
    await page.getByTestId('load-button').click()
    await page.getByTestId('load-quantity').fill('0')
    await page.getByTestId('load-submit').click()
    const form = page.getByTestId('load-form')
    await expect(form).toContainText('Whole number from 1 to 100000.')
    await expect(form).toContainText('Choose a free storage location.')
    await page.getByTestId('load-location').click()
    await expect(page.getByTestId('load-location-option-A1')).toHaveCount(0)
  })
})

test('changes from another session appear on the map within five seconds', async ({ browser, request }) => {
  const techToken = await apiLogin(request, 'technician')
  const [target] = await freeLocations(request, techToken)

  const observerContext = await browser.newContext()
  const observer = await observerContext.newPage()
  try {
    await uiLoginAndWaitForMap(observer, 'auditor')
    const cell = observer.getByTestId(`cell-${target}`)
    await expect(cell).toHaveAttribute('data-state', 'free')

    // Another session (the API, as a technician) loads a pallet; the observer must not reload.
    const pallet = await apiLoad(request, techToken, target)
    await expect(cell).toHaveAttribute('data-state', 'occupied', { timeout: 5000 })
    await expect(cell).toContainText(pallet.pallet_number)

    await request.post(`${API_BASE_URL}/api/operations/unload/`, {
      headers: auth(techToken),
      data: { location: target, expected_pallet_id: pallet.id },
    })
    await expect(cell).toHaveAttribute('data-state', 'free', { timeout: 5000 })
  } finally {
    await apiUnloadIfOccupied(request, techToken, target)
    await observerContext.close()
  }
})
