import { useEffect } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { meQuery } from '../lib/me'

// Landing page of the invitation email. supabase-js reads the session from
// the URL fragment on load; once "me" resolves we send the guest home.
export const Route = createFileRoute('/bienvenida')({
  component: WelcomePage,
})

function WelcomePage() {
  const navigate = useNavigate()
  const hashError = new URLSearchParams(window.location.hash.slice(1)).get('error_description')
  const me = useQuery(meQuery)

  useEffect(() => {
    if (me.data && me.data.kind !== 'anonymous') void navigate({ to: '/', replace: true })
  }, [me.data, navigate])

  if (hashError) {
    return (
      <main className="centered narrow">
        <h1>El enlace no es válido</h1>
        <p>Puede que haya caducado o que ya se haya usado. Pide a los novios que te lo reenvíen, o entra con tu correo.</p>
        <a href="/acceso">Entrar con mi correo</a>
      </main>
    )
  }
  return (
    <main className="centered narrow">
      <h1>¡Bienvenido!</h1>
      <p>Preparando tu invitación…</p>
    </main>
  )
}
