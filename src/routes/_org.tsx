import { Link, Outlet, createFileRoute, redirect } from '@tanstack/react-router'
import { meQuery } from '../lib/me'
import { supabase } from '../lib/supabase'

// Layout for the couple / organisers. Guests and strangers are sent away.
export const Route = createFileRoute('/_org')({
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery)
    if (me.kind !== 'member') throw redirect({ to: '/' })
    return { wedding: me.wedding }
  },
  component: OrgLayout,
})

function OrgLayout() {
  const { wedding } = Route.useRouteContext()
  return (
    <div className="layout">
      <header className="topbar">
        <strong>{wedding.name}</strong>
        <nav>
          <Link to="/panel">Resumen</Link>
          <Link to="/invitados">Invitados</Link>
          <Link to="/presupuesto">Presupuesto</Link>
          <Link to="/tareas">Tareas</Link>
          <Link to="/eventos">Eventos</Link>
        </nav>
        <button className="link" onClick={() => supabase.auth.signOut()}>
          Salir
        </button>
      </header>
      <main className="content">
        <Outlet />
      </main>
    </div>
  )
}
