import { useState } from 'react'
import type { FormEvent } from 'react'
import {
  Alert,
  Button,
  Card,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { ApiError, errorMessage } from '../api/client'
import { useCreateUser, useSetPassword, useUpdateUser, useUsers } from '../api/hooks'
import type { ManagedUser, Role } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../components/Toast'

function CreateUserDialog({ onClose }: { onClose: () => void }) {
  const create = useCreateUser()
  const toast = useToast()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>('technician')
  const [err, setErr] = useState<ApiError | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErr(null)
    try {
      const u = await create.mutateAsync({ username: username.trim(), password, role })
      toast(`User ${u.username} created as ${u.role}.`)
      onClose()
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2 : new ApiError(0, errorMessage(e2)))
    }
  }
  const fe = err?.fieldErrors ?? {}

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <form onSubmit={submit} noValidate data-testid="create-user-form">
        <DialogTitle>Create user</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {err && <Alert severity="error">{err.message}</Alert>}
            <TextField
              label="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              error={!!fe.username}
              helperText={fe.username?.join(' ')}
              required
              slotProps={{ htmlInput: { 'data-testid': 'new-username' } }}
            />
            <TextField
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={!!fe.password}
              helperText={fe.password?.join(' ') ?? 'At least 12 characters; not common or all-numeric.'}
              required
              slotProps={{ htmlInput: { 'data-testid': 'new-password' } }}
            />
            <TextField select label="Role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
              <MenuItem value="technician">Technician</MenuItem>
              <MenuItem value="auditor">Auditor</MenuItem>
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={create.isPending} data-testid="create-user-submit">
            Create
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

function PasswordDialog({ user, onClose }: { user: ManagedUser; onClose: () => void }) {
  const setPw = useSetPassword()
  const toast = useToast()
  const [password, setPassword] = useState('')
  const [err, setErr] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await setPw.mutateAsync({ id: user.id, password })
      toast(`Password updated for ${user.username}. Their existing sessions were signed out.`)
      onClose()
    } catch (e2) {
      setErr(e2 instanceof ApiError ? Object.values(e2.fieldErrors).flat().join(' ') || e2.message : errorMessage(e2))
    }
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <form onSubmit={submit} noValidate>
        <DialogTitle>Set password for {user.username}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {err && <Alert severity="error">{err}</Alert>}
            <TextField
              label="New password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              helperText="At least 12 characters."
              slotProps={{ htmlInput: { 'data-testid': 'set-password-input' } }}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={setPw.isPending} data-testid="set-password-submit">
            Save
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default function UsersPage() {
  const { user: me } = useAuth()
  const toast = useToast()
  const { data, error, isLoading } = useUsers()
  const update = useUpdateUser()
  const [creating, setCreating] = useState(false)
  const [pwUser, setPwUser] = useState<ManagedUser | null>(null)

  const patch = async (u: ManagedUser, body: { role?: Role; is_active?: boolean }, msg: string) => {
    try {
      await update.mutateAsync({ id: u.id, ...body })
      toast(msg)
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h5" component="h1" sx={{ fontWeight: 700 }}>
          User administration
        </Typography>
        <Button variant="contained" onClick={() => setCreating(true)} data-testid="create-user-button">
          Create user
        </Button>
      </Stack>
      {error && <Alert severity="error">{errorMessage(error)}</Alert>}
      {isLoading && <CircularProgress />}
      {data && (
        <Card>
          <TableContainer>
            <Table size="small" data-testid="users-table">
              <TableHead>
                <TableRow>
                  <TableCell>Username</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell>Access</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.map((u) => {
                  const self = u.id === me?.id
                  const isAdmin = u.role === 'admin'
                  return (
                    <TableRow key={u.id} data-testid={`user-row-${u.username}`}>
                      <TableCell>{u.username}</TableCell>
                      <TableCell>
                        {isAdmin ? (
                          <Chip size="small" label="admin" />
                        ) : (
                          <Select
                            size="small"
                            value={u.role}
                            onChange={(e) => patch(u, { role: e.target.value as Role }, `${u.username} is now ${e.target.value}.`)}
                          >
                            <MenuItem value="technician">technician</MenuItem>
                            <MenuItem value="auditor">auditor</MenuItem>
                          </Select>
                        )}
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          color={u.is_active ? 'success' : 'default'}
                          label={u.is_active ? 'Active' : 'Removed'}
                          data-testid={`user-status-${u.username}`}
                        />
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        <Button size="small" onClick={() => setPwUser(u)}>
                          Set password
                        </Button>
                        {!self && (
                          <Button
                            size="small"
                            color={u.is_active ? 'error' : 'primary'}
                            data-testid={`toggle-access-${u.username}`}
                            onClick={() =>
                              patch(
                                u,
                                { is_active: !u.is_active },
                                u.is_active ? `Access removed for ${u.username}.` : `Access restored for ${u.username}.`,
                              )
                            }
                          >
                            {u.is_active ? 'Remove access' : 'Restore access'}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}
      {creating && <CreateUserDialog onClose={() => setCreating(false)} />}
      {pwUser && <PasswordDialog user={pwUser} onClose={() => setPwUser(null)} />}
    </Stack>
  )
}
