import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from './client'
import type { Dashboard, LoadInput, Location, ManagedUser, Pallet, Role, Shuttle } from './types'

/** Poll interval for the map: < 5 s so other sessions' changes appear within the requirement. */
export const MAP_POLL_MS = 3000

export const useLocations = () =>
  useQuery({
    queryKey: ['locations'],
    queryFn: () => apiFetch<Location[]>('/api/locations/'),
    refetchInterval: MAP_POLL_MS,
    refetchIntervalInBackground: false,
  })

export const useShuttle = () =>
  useQuery({ queryKey: ['shuttle'], queryFn: () => apiFetch<Shuttle>('/api/shuttle/'), refetchInterval: 10000 })

export const useDashboard = () =>
  useQuery({ queryKey: ['dashboard'], queryFn: () => apiFetch<Dashboard>('/api/dashboard/'), refetchInterval: 5000 })

export const useUsers = () =>
  useQuery({ queryKey: ['users'], queryFn: () => apiFetch<ManagedUser[]>('/api/users/') })

function useInvalidateStock() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: ['locations'] })
    qc.invalidateQueries({ queryKey: ['dashboard'] })
  }
}

export function useLoadPallet() {
  const invalidate = useInvalidateStock()
  return useMutation({
    mutationFn: (input: LoadInput) =>
      apiFetch<{ detail: string; pallet: Pallet }>('/api/operations/load/', { method: 'POST', body: input }),
    onSettled: invalidate,
  })
}

export function useUnloadPallet() {
  const invalidate = useInvalidateStock()
  return useMutation({
    mutationFn: (input: { location: string; expected_pallet_id: number }) =>
      apiFetch<{ detail: string; pallet: Pallet }>('/api/operations/unload/', { method: 'POST', body: input }),
    onSettled: invalidate,
  })
}

function useInvalidateUsers() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ['users'] })
}

export function useCreateUser() {
  const invalidate = useInvalidateUsers()
  return useMutation({
    mutationFn: (input: { username: string; password: string; role: Role }) =>
      apiFetch<ManagedUser>('/api/users/', { method: 'POST', body: input }),
    onSuccess: invalidate,
  })
}

export function useUpdateUser() {
  const invalidate = useInvalidateUsers()
  return useMutation({
    mutationFn: ({ id, ...patch }: { id: number; role?: Role; is_active?: boolean }) =>
      apiFetch<ManagedUser>(`/api/users/${id}/`, { method: 'PATCH', body: patch }),
    onSettled: invalidate,
  })
}

export function useSetPassword() {
  return useMutation({
    mutationFn: ({ id, password }: { id: number; password: string }) =>
      apiFetch<void>(`/api/users/${id}/set-password/`, { method: 'POST', body: { password } }),
  })
}
