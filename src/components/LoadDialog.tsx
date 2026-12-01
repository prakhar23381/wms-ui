import { useState } from 'react'
import type { FormEvent } from 'react'
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { ApiError } from '../api/client'
import { useLoadPallet } from '../api/hooks'
import type { Location } from '../api/types'
import { useToast } from './Toast'

interface Props {
  open: boolean
  onClose: () => void
  locations: Location[]
  initialLocation?: string
}

type Fields = 'pallet_number' | 'barcode' | 'item_name' | 'quantity' | 'location'
const EMPTY = { pallet_number: '', barcode: '', item_name: '', quantity: '', location: '' }

function clientValidate(v: typeof EMPTY): Partial<Record<Fields, string>> {
  const e: Partial<Record<Fields, string>> = {}
  if (!/^[A-Za-z0-9][A-Za-z0-9-]{0,31}$/.test(v.pallet_number.trim()))
    e.pallet_number = 'Required: letters, digits, hyphens (max 32).'
  if (!/^[A-Za-z0-9-]{4,64}$/.test(v.barcode.trim())) e.barcode = 'Required: 4–64 letters, digits or hyphens.'
  if (!v.item_name.trim()) e.item_name = 'Required.'
  else if (v.item_name.trim().length > 120) e.item_name = 'Max 120 characters.'
  const q = Number(v.quantity)
  if (!Number.isInteger(q) || q < 1 || q > 100000) e.quantity = 'Whole number from 1 to 100000.'
  if (!v.location) e.location = 'Choose a free storage location.'
  return e
}

export default function LoadDialog({ open, onClose, locations, initialLocation }: Props) {
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'))
  const toast = useToast()
  const load = useLoadPallet()
  const [values, setValues] = useState({ ...EMPTY, location: initialLocation ?? '' })
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({})
  const [formError, setFormError] = useState<string | null>(null)

  const free = locations.filter((l) => !l.is_transfer_point && !l.pallet)
  // If the chosen location got occupied by another session, keep showing it so the error is visible.
  const options = values.location && !free.some((l) => l.code === values.location)
    ? [...free.map((l) => l.code), values.location]
    : free.map((l) => l.code)

  const set = (k: Fields) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [k]: e.target.value }))
    setErrors((er) => ({ ...er, [k]: undefined }))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    const errs = clientValidate(values)
    setErrors(errs)
    if (Object.keys(errs).length) return
    try {
      const res = await load.mutateAsync({
        pallet_number: values.pallet_number.trim().toUpperCase(),
        barcode: values.barcode.trim(),
        item_name: values.item_name.trim(),
        quantity: Number(values.quantity),
        location: values.location,
      })
      toast(res.detail, 'success')
      setValues(EMPTY)
      onClose()
    } catch (err) {
      if (err instanceof ApiError) {
        const fe: Partial<Record<Fields, string>> = {}
        for (const [k, msgs] of Object.entries(err.fieldErrors)) fe[k as Fields] = msgs.join(' ')
        setErrors(fe)
        setFormError(err.message)
      } else {
        setFormError('Load failed. Please try again.')
      }
    }
  }

  return (
    <Dialog open={open} onClose={onClose} fullScreen={fullScreen} fullWidth maxWidth="sm">
      <form onSubmit={submit} noValidate data-testid="load-form">
        <DialogTitle>Load pallet</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Alert severity="info" variant="outlined">
              The pallet is formed at transfer point A1 and the shuttle moves it to the chosen location.
            </Alert>
            {formError && (
              <Alert severity="error" data-testid="load-error">
                {formError}
              </Alert>
            )}
            <TextField
              label="Pallet number"
              value={values.pallet_number}
              onChange={set('pallet_number')}
              error={!!errors.pallet_number}
              helperText={errors.pallet_number ?? 'e.g. P-1042'}
              required
              autoFocus
              slotProps={{ htmlInput: { 'data-testid': 'load-pallet-number', maxLength: 32 } }}
            />
            <TextField
              label="Barcode"
              value={values.barcode}
              onChange={set('barcode')}
              error={!!errors.barcode}
              helperText={errors.barcode}
              required
              slotProps={{ htmlInput: { 'data-testid': 'load-barcode', maxLength: 64 } }}
            />
            <TextField
              label="Item / product name"
              value={values.item_name}
              onChange={set('item_name')}
              error={!!errors.item_name}
              helperText={errors.item_name}
              required
              slotProps={{ htmlInput: { 'data-testid': 'load-item-name', maxLength: 120 } }}
            />
            <TextField
              label="Quantity"
              type="number"
              value={values.quantity}
              onChange={set('quantity')}
              error={!!errors.quantity}
              helperText={errors.quantity}
              required
              slotProps={{ htmlInput: { 'data-testid': 'load-quantity', min: 1, max: 100000, step: 1, inputMode: 'numeric' } }}
            />
            <TextField
              select
              label="Destination location"
              value={values.location}
              onChange={set('location')}
              error={!!errors.location}
              helperText={errors.location ?? `${free.length} free storage location(s)`}
              required
              slotProps={{ select: { SelectDisplayProps: { 'data-testid': 'load-location' } as object } }}
            >
              {options.map((code) => (
                <MenuItem key={code} value={code} data-testid={`load-location-option-${code}`}>
                  {code}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={load.isPending} data-testid="load-submit">
            {load.isPending ? 'Loading…' : 'Load pallet'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
