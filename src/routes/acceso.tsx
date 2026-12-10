import { useState } from 'react'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { useMutation } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { meQuery } from '../lib/me'

export const Route = createFileRoute('/acceso')({
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery)
    if (me.kind !== 'anonymous') throw redirect({ to: '/' })
  },
  component: LoginPage,
})

function LoginPage() {
  const [email, setEmail] = useState('')
  const send = useMutation({
    mutationFn: async (address: string) => {
      const { error } = await supabase.auth.signInWithOtp({
        email: address,
        options: {
          // Accounts only exist by invitation: never create one here.
          shouldCreateUser: false,
          emailRedirectTo: `${window.location.origin}/acceso`,
        },
      })
      if (error) throw error
    },
  })

  return (
    <main className="centered narrow">
      <h1>Bodorrio</h1>
      {send.isSuccess ? (
        <p>
          Te hemos enviado un enlace de acceso a <strong>{email}</strong>. Ábrelo desde este mismo
          dispositivo.
        </p>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            send.mutate(email.trim())
          }}
        >
          <label>
            Correo electrónico
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <button type="submit" disabled={send.isPending}>
            {send.isPending ? 'Enviando…' : 'Enviarme un enlace de acceso'}
          </button>
          {send.isError && (
            <p className="error">
              No hemos podido enviar el enlace. El acceso es solo por invitación: comprueba que es el
              correo con el que te invitaron.
            </p>
          )}
        </form>
      )}
    </main>
  )
}
