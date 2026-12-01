import { useState } from 'react'
import { Alert, Box, Button, Card, CardContent, Chip, CircularProgress, Stack, Typography } from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import { useLocations } from '../api/hooks'
import { useAuth } from '../auth/AuthContext'
import WarehouseGrid, { Legend } from '../components/WarehouseGrid'
import LoadDialog from '../components/LoadDialog'
import PalletDrawer from '../components/PalletDrawer'
import type { Location } from '../api/types'
import { errorMessage } from '../api/client'
import { useToast } from '../components/Toast'

export default function MapPage() {
  const { can } = useAuth()
  const toast = useToast()
  const { data, error, isLoading, dataUpdatedAt } = useLocations()
  const [selectedCode, setSelectedCode] = useState<string | null>(null)
  const [loadOpen, setLoadOpen] = useState(false)
  const [loadTarget, setLoadTarget] = useState<string | undefined>()

  const locations = data ?? []
  // Always resolve the selection against fresh data so the drawer reflects other sessions' changes.
  const selected = locations.find((l) => l.code === selectedCode) ?? null
  const storage = locations.filter((l) => !l.is_transfer_point)
  const occupied = storage.filter((l) => l.pallet).length

  const onSelect = (loc: Location) => {
    if (loc.is_transfer_point) {
      toast('A1 is the transfer point: pallets enter and leave here and are not stored.', 'info')
      return
    }
    if (loc.pallet) {
      setSelectedCode(loc.code)
    } else if (can.operate) {
      setLoadTarget(loc.code)
      setLoadOpen(true)
    } else {
      toast(`${loc.code} is free.`, 'info')
    }
  }

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}>
        <Box>
          <Typography variant="h5" component="h1" sx={{ fontWeight: 700 }}>
            Warehouse map
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Select an occupied location to see its pallet{can.operate ? '; select a free one to load into it.' : '.'}
          </Typography>
        </Box>
        {can.operate && (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => {
              setLoadTarget(undefined)
              setLoadOpen(true)
            }}
            data-testid="load-button"
            disabled={!data}
          >
            Load pallet
          </Button>
        )}
      </Stack>

      {error && (
        <Alert severity="error" data-testid="map-error">
          {errorMessage(error)}
        </Alert>
      )}

      <Card>
        <CardContent>
          <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap', rowGap: 1 }}>
            <Chip color="error" label={`Occupied: ${occupied}`} data-testid="count-occupied" />
            <Chip color="success" label={`Free: ${storage.length - occupied}`} data-testid="count-free" />
            {dataUpdatedAt > 0 && (
              <Chip variant="outlined" label={`Updated ${new Date(dataUpdatedAt).toLocaleTimeString()}`} />
            )}
          </Stack>
          {isLoading ? (
            <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 240 }}>
              <CircularProgress />
            </Box>
          ) : (
            <Box sx={{ display: 'flex', justifyContent: 'center' }}>
              <WarehouseGrid locations={locations} selected={selectedCode} onSelect={onSelect} />
            </Box>
          )}
          <Box sx={{ mt: 2 }}>
            <Legend />
          </Box>
        </CardContent>
      </Card>

      <PalletDrawer location={selected} canOperate={can.operate} onClose={() => setSelectedCode(null)} />
      {loadOpen && (
        <LoadDialog open onClose={() => setLoadOpen(false)} locations={locations} initialLocation={loadTarget} />
      )}
    </Stack>
  )
}
