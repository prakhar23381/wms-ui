import { expect } from '@playwright/test'
import type { APIRequestContext, Page } from '@playwright/test'

export type Role = 'admin' | 'auditor' | 'technician'

export const API_BASE_URL = (
  process.env.API_BASE_URL ||
  process.env.VITE_API_BASE_URL ||
  process.env.REACT_APP_API_BASE_URL ||
  'http://127.0.0.1:8000'
).replace(/\/+$/, '')

/** Demo credentials come only from the environment (never hard-coded). */
export function creds(role: Role) {
  const prefix = `EVAL_${role.toUpperCase()}`
  const username = process.env[`${prefix}_USERNAME`]
  const password = process.env[`${prefix}_PASSWORD`]
  if (!username || !password) {
    throw new Error(`Set ${prefix}_USERNAME and ${prefix}_PASSWORD before running the tests.`)
  }
  return { username, password }
}

/** Short unique suffix so repeated runs never collide on pallet numbers/barcodes/usernames. */
export function uniqueId() {
  return `${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`.toUpperCase()
}

export async function apiLogin(request: APIRequestContext, role: Role): Promise<string> {
  const res = await request.post(`${API_BASE_URL}/api/auth/login/`, { data: creds(role) })
  expect(res.status(), `API login as ${role}`).toBe(200)
  return (await res.json()).token
}

export const auth = (token: string) => ({ Authorization: `Token ${token}` })

interface ApiLocation {
  code: string
  is_transfer_point: boolean
  pallet: { id: number; pallet_number: string } | null
}

export async function getLocations(request: APIRequestContext, token: string): Promise<ApiLocation[]> {
  const res = await request.get(`${API_BASE_URL}/api/locations/`, { headers: auth(token) })
  expect(res.ok()).toBeTruthy()
  return res.json()
}

/** Pick free storage locations at run time, so tests work whatever the current stock is. */
export async function freeLocations(request: APIRequestContext, token: string, count = 1): Promise<string[]> {
  const free = (await getLocations(request, token)).filter((l) => !l.is_transfer_point && !l.pallet).map((l) => l.code)
  if (free.length < count) throw new Error(`Need ${count} free storage location(s) but only ${free.length} are free.`)
  // Use the last free ones; keeps away from cells humans commonly click first.
  return free.slice(-count)
}

export async function apiLoad(request: APIRequestContext, token: string, location: string, tag = uniqueId()) {
  const body = {
    pallet_number: `E2E-${tag}`,
    barcode: `BCE2E${tag}`,
    item_name: `E2E item ${tag}`,
    quantity: 7,
    location,
  }
  const res = await request.post(`${API_BASE_URL}/api/operations/load/`, { headers: auth(token), data: body })
  expect(res.status(), await res.text()).toBe(201)
  return { ...body, id: (await res.json()).pallet.id as number }
}

/** Teardown helper: leave the location free if a test left a pallet behind. */
export async function apiUnloadIfOccupied(request: APIRequestContext, token: string, location: string) {
  const loc = (await getLocations(request, token)).find((l) => l.code === location)
  if (loc?.pallet) {
    await request.post(`${API_BASE_URL}/api/operations/unload/`, { headers: auth(token), data: { location } })
  }
}

export async function uiLogin(page: Page, role: Role | { username: string; password: string }) {
  const c = typeof role === 'string' ? creds(role) : role
  await page.goto('/login')
  await page.getByTestId('login-username').fill(c.username)
  await page.getByTestId('login-password').fill(c.password)
  await page.getByTestId('login-submit').click()
}

export async function uiLoginAndWaitForMap(page: Page, role: Role) {
  await uiLogin(page, role)
  await expect(page.getByTestId('current-role')).toHaveText(role)
  await expect(page.getByTestId('warehouse-grid')).toBeVisible()
}
