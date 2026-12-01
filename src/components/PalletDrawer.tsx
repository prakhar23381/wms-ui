import { useState } from 'react'
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  Drawer,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import type { Location } from '../api/types'
import { useUnloadPallet } from '../api/hooks'
import { errorMessage } from '../api/client'
import { useToast } from './Toast'

interface Props {
  location: Location | null
  canOperate: boolean
  onClose: () => void
}

export const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : '—')

export default function PalletDrawer({ location, canOperate, onClose }: Props) {
  const theme = useTheme()
  const mobile = useMediaQuery(theme.breakpoints.down('sm'))
  const toast = useToast()
  const unload = useUnloadPallet()
  const [confirm, setConfirm] = useState(false)
  const pallet = location?.pallet

  const doUnload = async () => {
    if (!location || !pallet) return
    try {
      const res = await unload.mutateAsync({ location: location.code, expected_pallet_id: pallet.id })
      toast(res.detail, 'success')
      setConfirm(false)
      onClose()
    } catch (err) {
      toast(errorMessage(err), 'error')
      setConfirm(false)
    }
  }

  const rows: [string, string | number][] = pallet
    ? [
        ['Location', location!.code],
        ['Pallet number', pallet.pallet_number],
        ['Barcode', pallet.barcode],
        ['Item / product', pallet.item_name],
        ['Quantity', pallet.quantity],
        ['Loaded at', fmt(pallet.loaded_at)],
        ['Loaded by', pallet.loaded_by ?? '—'],
      ]
    : []

  return (
    <>
      <Drawer anchor={mobile ? 'bottom' : 'right'} open={!!pallet} onClose={onClose}>
        <Box sx={{ width: mobile ? 'auto' : 360, p: 3 }} data-testid="pallet-details">
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            Pallet details
          </Typography>
          <Divider sx={{ my: 2 }} />
          <Stack spacing={1.25}>
            {rows.map(([k, v]) => (
              <Box key={k} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
                <Typography variant="body2" color="text.secondary">
                  {k}
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600, textAlign: 'right', wordBreak: 'break-word' }} data-testid={`detail-${k.toLowerCase().replace(/[^a-z]+/g, '-')}`}>
                  {v}
                </Typography>
              </Box>
            ))}
          </Stack>
          <Stack direction="row" spacing={1} sx={{ mt: 3 }}>
            {canOperate && (
              <Button variant="contained" color="error" onClick={() => setConfirm(true)} data-testid="unload-button">
                Unload to A1
              </Button>
            )}
            <Button onClick={onClose}>Close</Button>
          </Stack>
        </Box>
      </Drawer>
      <Dialog open={confirm} onClose={() => setConfirm(false)}>
        <DialogTitle>Unload pallet?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            The shuttle will return pallet <b>{pallet?.pallet_number}</b> from <b>{location?.code}</b> to A1 and it will
            leave warehouse stock. This cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(false)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={doUnload} disabled={unload.isPending} data-testid="unload-confirm">
            {unload.isPending ? 'Unloading…' : 'Unload'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
