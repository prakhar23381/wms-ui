export type Role = 'admin' | 'auditor' | 'technician'

export interface UserSummary {
  id: number
  username: string
  role: Role
}

export interface Pallet {
  id: number
  pallet_number: string
  barcode: string
  item_name: string
  quantity: number
  location: string
  status: 'IN_STOCK' | 'UNLOADED'
  loaded_at: string
  loaded_by: string | null
  unloaded_at: string | null
  unloaded_by: string | null
}

export interface Location {
  code: string
  row: number
  column: string
  is_transfer_point: boolean
  pallet: Pallet | null
}

export interface Shuttle {
  identifier: string
  status: string
  battery_percent: number
  updated_at: string
}

export interface HistoryPoint {
  date: string
  occupied: number
  free: number
  is_live: boolean
}

export interface Movement {
  id: number
  type: 'LOAD' | 'UNLOAD'
  pallet_number: string
  item_name: string
  location: string
  performed_by: string | null
  created_at: string
}

export interface Dashboard {
  total_storage: number
  occupied: number
  free: number
  occupancy_pct: number
  history: HistoryPoint[]
  history_definition: string
  in_stock_pallets: Pallet[]
  recent_movements: Movement[]
}

export interface ManagedUser {
  id: number
  username: string
  role: Role
  is_active: boolean
  date_joined: string
  last_login: string | null
}

export interface LoadInput {
  pallet_number: string
  barcode: string
  item_name: string
  quantity: number
  location: string
}
