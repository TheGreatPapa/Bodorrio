import { Link, Outlet, createFileRoute, redirect } from '@tanstack/react-router'
import { meQuery } from '../lib/me'
import { supabase } from '../lib/supabase'
import { TERMS_VERSION } from '../lib/terms'

// Layout for invited guests.
export const Route = createFileRoute('/_invitado')({
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery)
    if (me.kind !== 'guest') throw redirect({ to: '/' })
    // Also enforced by RLS: without accepted terms the data comes back empty.
    if (me.guest.terms_version !== TERMS_VERSION) throw redirect({ to: '/condiciones' })
    return { wedding: me.wedding, guest: me.guest }
  },
  component: () => (
    <div className="layout">
      <header className="topbar">
        <strong>Bodorrio</strong>
        <nav>
          <Link to="/condiciones">Condiciones</Link>
        </nav>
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
