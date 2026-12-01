import { Alert, Button, Stack } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'

export default function ForbiddenPage() {
  return (
    <Stack spacing={2} sx={{ maxWidth: 520 }}>
      <Alert severity="warning" data-testid="forbidden">
        Your role does not have access to this page.
      </Alert>
      <Button component={RouterLink} to="/" variant="outlined" sx={{ alignSelf: 'flex-start' }}>
        Back to warehouse map
      </Button>
    </Stack>
  )
}
