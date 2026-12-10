import { useState } from 'react'
import { createFileRoute, redirect, useNavigate, useRouter } from '@tanstack/react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase, unwrap } from '../lib/supabase'
import { meQuery } from '../lib/me'
import { TERMS_VERSION, termsSections } from '../lib/terms'
import { MutationError } from '../components/ui'

// Guests land here until they accept the current terms. Already-accepted
// guests can come back to read them.
export const Route = createFileRoute('/condiciones')({
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery)
    if (me.kind !== 'guest') throw redirect({ to: '/' })
    return { wedding: me.wedding, guest: me.guest }
  },
  component: TermsPage,
})

function TermsPage() {
  const { wedding, guest } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const router = useRouter()
  const navigate = useNavigate()
  const [checked, setChecked] = useState(false)
  const accepted = guest.terms_version === TERMS_VERSION

  const accept = useMutation({
    mutationFn: async () => unwrap(await supabase.rpc('accept_terms', { p_version: TERMS_VERSION })),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: meQuery.queryKey })
      await router.invalidate()
      await navigate({ to: '/mi-boda' })
    },
  })

  return (
    <main className="content narrow stack">
      <p className="muted">Hola, {guest.first_name}</p>
      <h1>Condiciones y privacidad</h1>
      <p>Antes de ver los detalles de la boda y confirmar asistencia, léelas y acéptalas.</p>
      {termsSections(wedding.name).map((s) => (
        <section key={s.title} className="stack">
          <h2>{s.title}</h2>
          {s.body.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </section>
      ))}
      <p className="muted small">Versión {TERMS_VERSION}</p>
      {accepted ? (
        <a href="/mi-boda">Volver</a>
      ) : (
        <div className="card stack">
          <label className="inline">
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
            He leído y acepto las condiciones
          </label>
          <div className="row">
            <button disabled={!checked || accept.isPending} onClick={() => accept.mutate()}>
              Aceptar y continuar
            </button>
            <button className="secondary" onClick={() => supabase.auth.signOut()}>
              No acepto, salir
            </button>
          </div>
          <MutationError error={accept.error} />
        </div>
      )}
    </main>
  )
}
