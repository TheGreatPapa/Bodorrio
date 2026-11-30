import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'
import { meQuery } from '../lib/me'
import { supabase } from '../lib/supabase'

// Layout for invited guests.
export const Route = createFileRoute('/_invitado')({
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery)
    if (me.kind !== 'guest') throw redirect({ to: '/' })
    return { wedding: me.wedding, guest: me.guest }
  },
  component: () => (
    <div className="layout">
      <header className="topbar">
        <strong>Bodorrio</strong>
        <span />
        <button className="link" onClick={() => supabase.auth.signOut()}>
          Salir
        </button>
      </header>
      <main className="content narrow">
        <Outlet />
      </main>
    </div>
  ),
})
