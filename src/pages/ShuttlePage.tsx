import { Alert, Box, Card, CardContent, Chip, CircularProgress, LinearProgress, Stack, Typography } from '@mui/material'
import { useShuttle } from '../api/hooks'
import { errorMessage } from '../api/client'

const STATUS_COLOR: Record<string, 'success' | 'warning' | 'info' | 'default'> = {
  IDLE: 'success',
  BUSY: 'warning',
  CHARGING: 'info',
  OFFLINE: 'default',
}

export default function ShuttlePage() {
  const { data, error, isLoading } = useShuttle()

  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1" sx={{ fontWeight: 700 }}>
        Shuttle status
      </Typography>
      {error && <Alert severity="error">{errorMessage(error)}</Alert>}
      {isLoading && <CircularProgress />}
      {data && (
        <Card sx={{ maxWidth: 480 }} data-testid="shuttle-card">
          <CardContent>
            <Stack spacing={2}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>
                  <Typography variant="overline" color="text.secondary">
                    Identifier
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 700 }} data-testid="shuttle-identifier">
                    {data.identifier}
                  </Typography>
                </Box>
                <Chip label={data.status} color={STATUS_COLOR[data.status] ?? 'default'} data-testid="shuttle-status" />
              </Box>
              <Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="body2" color="text.secondary">
                    Battery
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700 }} data-testid="shuttle-battery">
                    {data.battery_percent}%
                  </Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={data.battery_percent}
                  color={data.battery_percent < 20 ? 'error' : data.battery_percent < 50 ? 'warning' : 'success'}
                  sx={{ height: 10, borderRadius: 5, mt: 0.5 }}
                  aria-label={`Battery ${data.battery_percent} percent`}
                />
              </Box>
              <Typography variant="caption" color="text.secondary">
                Values are stored in the database. Last updated {new Date(data.updated_at).toLocaleString()}.
              </Typography>
            </Stack>
          </CardContent>
        </Card>
      )}
    </Stack>
  )
}
