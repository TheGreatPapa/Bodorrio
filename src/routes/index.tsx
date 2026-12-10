import { createFileRoute, redirect } from '@tanstack/react-router'
import { meQuery } from '../lib/me'

// Sends each kind of user to their home.
export const Route = createFileRoute('/')({
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery)
    switch (me.kind) {
      case 'anonymous':
        throw redirect({ to: '/acceso' })
      case 'none':
        throw redirect({ to: '/nueva-boda' })
      case 'member':
        throw redirect({ to: '/panel' })
      case 'guest':
        throw redirect({ to: '/mi-boda' })
    }
  },
})
