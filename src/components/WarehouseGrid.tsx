import { Box, Typography } from '@mui/material'
import type { Location } from '../api/types'

export const COLORS = {
  free: { bg: '#2e7d32', fg: '#ffffff' },
  occupied: { bg: '#c62828', fg: '#ffffff' },
  transfer: { bg: '#37474f', fg: '#ffffff' },
}

const COLUMNS = ['A', 'B', 'C', 'D', 'E']
const ROWS = [1, 2, 3, 4, 5]

export function cellState(loc: Location): 'transfer' | 'occupied' | 'free' {
  if (loc.is_transfer_point) return 'transfer'
  return loc.pallet ? 'occupied' : 'free'
}

interface Props {
  locations: Location[]
  selected?: string | null
  onSelect: (loc: Location) => void
}

export default function WarehouseGrid({ locations, selected, onSelect }: Props) {
  const byCode = new Map(locations.map((l) => [l.code, l]))

  const header = (text: string | number) => (
    <Box sx={{ display: 'grid', placeItems: 'center', fontWeight: 700, color: 'text.secondary', fontSize: 14 }}>
      {text}
    </Box>
  )

  return (
    <Box
      role="grid"
      aria-label="Warehouse floor map"
      data-testid="warehouse-grid"
      sx={{
        display: 'grid',
        gridTemplateColumns: 'clamp(16px, 4vw, 28px) repeat(5, minmax(0, 1fr))',
        gap: { xs: 0.75, sm: 1.25 },
        width: '100%',
        maxWidth: 640,
      }}
    >
      {header('')}
      {COLUMNS.map((c) => (
        <Box key={c}>{header(c)}</Box>
      ))}
      {ROWS.map((r) => [
        <Box key={`h${r}`}>{header(r)}</Box>,
        ...COLUMNS.map((c) => {
          const code = `${c}${r}`
          const loc = byCode.get(code)
          if (!loc) return <Box key={code} />
          const state = cellState(loc)
          const color = COLORS[state]
          const label = state === 'transfer' ? 'Transfer' : state === 'occupied' ? 'Occupied' : 'Free'
          const aria =
            state === 'occupied'
              ? `${code} occupied by pallet ${loc.pallet!.pallet_number}`
              : state === 'transfer'
                ? `${code} transfer point`
                : `${code} free`
          return (
            <Box
              key={code}
              component="button"
              type="button"
              role="gridcell"
              aria-label={aria}
              aria-selected={selected === code}
              data-testid={`cell-${code}`}
              data-state={state}
              onClick={() => onSelect(loc)}
              sx={{
                aspectRatio: '1 / 1',
                minWidth: 0,
                border: state === 'transfer' ? '3px dashed #b0bec5' : '2px solid transparent',
                outline: selected === code ? '3px solid #ffb300' : 'none',
                outlineOffset: 2,
                borderRadius: 2,
                bgcolor: color.bg,
                color: color.fg,
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                p: 0.5,
                font: 'inherit',
                overflow: 'hidden',
                transition: 'transform 80ms, filter 80ms',
                '&:hover': { filter: 'brightness(1.1)' },
                '&:active': { transform: 'scale(0.97)' },
                '&:focus-visible': { outline: '3px solid #1976d2' },
              }}
            >
              <Typography sx={{ fontWeight: 800, fontSize: { xs: 14, sm: 20 }, lineHeight: 1.1 }}>{code}</Typography>
              <Typography
                data-testid={`cell-${code}-label`}
                sx={{ fontSize: { xs: 9, sm: 12 }, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.3 }}
              >
                {state === 'transfer' ? '⇄ ' : state === 'occupied' ? '■ ' : '□ '}
                {label}
              </Typography>
              {loc.pallet && (
                <Typography
                  sx={{
                    fontSize: { xs: 9, sm: 12 },
                    maxWidth: '100%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    opacity: 0.95,
                  }}
                >
                  {loc.pallet.pallet_number}
                </Typography>
              )}
            </Box>
          )
        }),
      ])}
    </Box>
  )
}

export function Legend() {
  const items = [
    { key: 'free', label: '□ Free storage location', ...COLORS.free },
    { key: 'occupied', label: '■ Occupied storage location', ...COLORS.occupied },
    { key: 'transfer', label: '⇄ A1 transfer point (pallets enter/leave)', ...COLORS.transfer },
  ]
  return (
    <Box component="ul" data-testid="legend" sx={{ listStyle: 'none', p: 0, m: 0, display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
      {items.map((i) => (
        <Box component="li" key={i.key} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ width: 18, height: 18, borderRadius: 1, bgcolor: i.bg, flexShrink: 0 }} />
          <Typography variant="body2">{i.label}</Typography>
        </Box>
      ))}
    </Box>
  )
}
