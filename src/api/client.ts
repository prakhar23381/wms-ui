export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL

const TOKEN_KEY = 'wms.token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  status: number
  code: string
  fieldErrors: Record<string, string[]>

  constructor(status: number, detail: string, code = 'error', fieldErrors: Record<string, string[]> = {}) {
    super(detail)
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

export async function apiFetch<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const token = tokenStore.get()
  if (token) headers.Authorization = `Token ${token}`
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'

  let res: Response
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. It may be waking up (free hosting) — retrying shortly.', 'network')
  }

  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 401 && token) {
      tokenStore.clear()
      window.dispatchEvent(new Event('wms:logout'))
    }
    throw new ApiError(res.status, data.detail ?? `Request failed (${res.status})`, data.code, data.field_errors ?? {})
  }
  return data as T
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong.'
}
