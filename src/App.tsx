import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Box, CircularProgress } from '@mui/material'
import type { ReactNode } from 'react'
import { useAuth } from './auth/AuthContext'
import Layout from './components/Layout'
import LoginPage from './pages/LoginPage'
import MapPage from './pages/MapPage'
import ShuttlePage from './pages/ShuttlePage'
import DashboardPage from './pages/DashboardPage'
import UsersPage from './pages/UsersPage'
import ForbiddenPage from './pages/ForbiddenPage'

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth()
  const location = useLocation()
  if (!ready) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    )
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <>{children}</>
}

function RequireCapability({ allowed, children }: { allowed: boolean; children: ReactNode }) {
  return allowed ? <>{children}</> : <ForbiddenPage />
}

export default function App() {
  const { can } = useAuth()
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/" element={<MapPage />} />
        <Route path="/shuttle" element={<ShuttlePage />} />
        <Route
          path="/dashboard"
          element={
            <RequireCapability allowed={can.audit}>
              <DashboardPage />
            </RequireCapability>
          }
        />
        <Route
          path="/users"
          element={
            <RequireCapability allowed={can.admin}>
              <UsersPage />
            </RequireCapability>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
