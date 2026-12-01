import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import {
  AppBar,
  Box,
  Button,
  Chip,
  Container,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Toolbar,
  Typography,
} from '@mui/material'
import MenuIcon from '@mui/icons-material/Menu'
import { useAuth } from '../auth/AuthContext'

export default function Layout() {
  const { user, logout, can } = useAuth()
  const [open, setOpen] = useState(false)

  const links = [
    { to: '/', label: 'Warehouse map', show: true },
    { to: '/shuttle', label: 'Shuttle', show: true },
    { to: '/dashboard', label: 'Dashboard', show: can.audit },
    { to: '/users', label: 'Users', show: can.admin },
  ].filter((l) => l.show)

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f5f7fa' }}>
      <AppBar position="sticky" elevation={1}>
        <Toolbar sx={{ gap: 1 }}>
          <IconButton
            color="inherit"
            edge="start"
            aria-label="Open navigation"
            onClick={() => setOpen(true)}
            sx={{ display: { md: 'none' } }}
          >
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" sx={{ fontWeight: 700, mr: 2, whiteSpace: 'nowrap' }}>
            WMS
          </Typography>
          <Box component="nav" sx={{ display: { xs: 'none', md: 'flex' }, gap: 0.5, flexGrow: 1 }}>
            {links.map((l) => (
              <Button
                key={l.to}
                component={NavLink}
                to={l.to}
                end
                color="inherit"
                data-testid={`nav-${l.label.split(' ')[0].toLowerCase()}`}
                sx={{ '&.active': { bgcolor: 'rgba(255,255,255,0.18)' } }}
              >
                {l.label}
              </Button>
            ))}
          </Box>
          <Box sx={{ flexGrow: { xs: 1, md: 0 } }} />
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
            <Typography
              variant="body2"
              data-testid="current-user"
              sx={{ display: { xs: 'none', sm: 'block' }, overflow: 'hidden', textOverflow: 'ellipsis' }}
            >
              {user?.username}
            </Typography>
            <Chip
              size="small"
              label={user?.role}
              data-testid="current-role"
              sx={{ bgcolor: 'rgba(255,255,255,0.2)', color: 'inherit', textTransform: 'capitalize' }}
            />
            <Button color="inherit" onClick={logout} data-testid="logout">
              Log out
            </Button>
          </Box>
        </Toolbar>
      </AppBar>

      <Drawer open={open} onClose={() => setOpen(false)}>
        <List sx={{ width: 240 }}>
          {links.map((l) => (
            <ListItemButton key={l.to} component={NavLink} to={l.to} end onClick={() => setOpen(false)}>
              <ListItemText primary={l.label} />
            </ListItemButton>
          ))}
        </List>
      </Drawer>

      <Container maxWidth="lg" sx={{ py: { xs: 2, md: 3 }, px: { xs: 1.5, sm: 3 } }}>
        <Outlet />
      </Container>
    </Box>
  )
}
