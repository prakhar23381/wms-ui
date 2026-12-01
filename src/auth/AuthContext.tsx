import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { apiFetch, tokenStore } from '../api/client'
import type { Role, UserSummary } from '../api/types'

interface AuthState {
  user: UserSummary | null
  ready: boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
  can: { operate: boolean; audit: boolean; admin: boolean }
}

const AuthContext = createContext<AuthState | null>(null)

const USER_KEY = 'wms.user'

export function hasRole(user: UserSummary | null, ...roles: Role[]) {
  return !!user && roles.includes(user.role)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const [user, setUser] = useState<UserSummary | null>(() => {
    const raw = localStorage.getItem(USER_KEY)
    return raw && tokenStore.get() ? (JSON.parse(raw) as UserSummary) : null
  })
  const [ready, setReady] = useState(!tokenStore.get())

  const clear = useCallback(() => {
    tokenStore.clear()
    localStorage.removeItem(USER_KEY)
    setUser(null)
    qc.clear()
  }, [qc])

  // Re-validate a stored token on start-up (role may have changed, access may be removed).
  useEffect(() => {
    if (!tokenStore.get()) return
    apiFetch<UserSummary>('/api/auth/me/')
      .then((u) => {
        setUser(u)
        localStorage.setItem(USER_KEY, JSON.stringify(u))
      })
      .catch((e) => {
        if (e?.status === 401) clear()
      })
      .finally(() => setReady(true))
  }, [clear])

  // Any 401 from the API (token revoked, user deactivated) logs the session out.
  useEffect(() => {
    const onLogout = () => clear()
    window.addEventListener('wms:logout', onLogout)
    return () => window.removeEventListener('wms:logout', onLogout)
  }, [clear])

  const login = useCallback(async (username: string, password: string) => {
    const res = await apiFetch<{ token: string; user: UserSummary }>('/api/auth/login/', {
      method: 'POST',
      body: { username, password },
    })
    tokenStore.set(res.token)
    localStorage.setItem(USER_KEY, JSON.stringify(res.user))
    setUser(res.user)
    setReady(true)
  }, [])

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout/', { method: 'POST' })
    } catch {
      /* token may already be invalid */
    }
    clear()
  }, [clear])

  const value = useMemo<AuthState>(
    () => ({
      user,
      ready,
      login,
      logout,
      can: {
        operate: hasRole(user, 'technician', 'admin'),
        audit: hasRole(user, 'auditor', 'admin'),
        admin: hasRole(user, 'admin'),
      },
    }),
    [user, ready, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
