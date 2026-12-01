import {
  Alert,
  Box,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useDashboard } from '../api/hooks'
import { errorMessage } from '../api/client'
import { COLORS } from '../components/WarehouseGrid'
import { fmt } from '../components/PalletDrawer'

function Stat({ label, value, testId, color }: { label: string; value: string | number; testId: string; color?: string }) {
  return (
    <Card sx={{ flex: '1 1 140px' }}>
      <CardContent>
        <Typography variant="overline" color="text.secondary">
          {label}
        </Typography>
        <Typography variant="h4" sx={{ fontWeight: 700, color }} data-testid={testId}>
          {value}
        </Typography>
      </CardContent>
    </Card>
  )
}

const dayLabel = (iso: string, live: boolean) => {
  if (live) return 'Today (now)'
  const d = new Date(`${iso}T00:00:00`)
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
}

export default function DashboardPage() {
  const { data, error, isLoading } = useDashboard()

  if (isLoading) return <CircularProgress />
  if (error || !data) return <Alert severity="error">{errorMessage(error)}</Alert>

  const chart = data.history.map((h) => ({ ...h, label: dayLabel(h.date, h.is_live) }))

  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1" sx={{ fontWeight: 700 }}>
        Auditor dashboard
      </Typography>

      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
        <Stat label="Occupied" value={data.occupied} testId="stat-occupied" color={COLORS.occupied.bg} />
        <Stat label="Free" value={data.free} testId="stat-free" color={COLORS.free.bg} />
        <Stat label="Utilisation" value={`${data.occupancy_pct}%`} testId="stat-utilisation" />
        <Stat label="Storage capacity" value={data.total_storage} testId="stat-capacity" />
      </Stack>

      <Card>
        <CardContent>
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            Occupancy — last 7 days
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }} data-testid="history-definition">
            {data.history_definition} Values are derived from recorded pallet load/unload times, so history
            and the live map share one source of truth.
          </Typography>
          <Box sx={{ width: '100%', height: 300 }} data-testid="history-chart">
            <ResponsiveContainer>
              <BarChart data={chart} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={0} angle={-20} textAnchor="end" height={50} />
                <YAxis domain={[0, data.total_storage]} allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="occupied" name="Occupied" stackId="a" fill={COLORS.occupied.bg} />
                <Bar dataKey="free" name="Free" stackId="a" fill={COLORS.free.bg} />
              </BarChart>
            </ResponsiveContainer>
          </Box>
          <TableContainer sx={{ mt: 1 }}>
            <Table size="small" aria-label="Daily occupancy values">
              <TableHead>
                <TableRow>
                  <TableCell>Day</TableCell>
                  <TableCell align="right">Occupied</TableCell>
                  <TableCell align="right">Free</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {chart.map((h) => (
                  <TableRow key={h.date}>
                    <TableCell>{h.label}</TableCell>
                    <TableCell align="right">{h.occupied}</TableCell>
                    <TableCell align="right">{h.free}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
            Pallets in stock ({data.in_stock_pallets.length})
          </Typography>
          <TableContainer>
            <Table size="small" data-testid="in-stock-table">
              <TableHead>
                <TableRow>
                  <TableCell>Location</TableCell>
                  <TableCell>Pallet</TableCell>
                  <TableCell>Barcode</TableCell>
                  <TableCell>Item</TableCell>
                  <TableCell align="right">Qty</TableCell>
                  <TableCell>Loaded</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.in_stock_pallets.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{p.location}</TableCell>
                    <TableCell>{p.pallet_number}</TableCell>
                    <TableCell>{p.barcode}</TableCell>
                    <TableCell>{p.item_name}</TableCell>
                    <TableCell align="right">{p.quantity}</TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {fmt(p.loaded_at)} {p.loaded_by ? `· ${p.loaded_by}` : ''}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
            Recent movements
          </Typography>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>When</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Pallet</TableCell>
                  <TableCell>Location</TableCell>
                  <TableCell>By</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.recent_movements.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{fmt(m.created_at)}</TableCell>
                    <TableCell>
                      <Chip size="small" label={m.type} color={m.type === 'LOAD' ? 'primary' : 'default'} />
                    </TableCell>
                    <TableCell>
                      {m.pallet_number} · {m.item_name}
                    </TableCell>
                    <TableCell>{m.location}</TableCell>
                    <TableCell>{m.performed_by ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>
    </Stack>
  )
}
