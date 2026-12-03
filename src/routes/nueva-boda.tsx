import { useState } from 'react'
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase, unwrap } from '../lib/supabase'
import { meQuery } from '../lib/me'

export const Route = createFileRoute('/nueva-boda')({
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery)
    if (me.kind !== 'none') throw redirect({ to: '/' })
  },
  component: NewWeddingPage,
})

function NewWeddingPage() {
  const [name, setName] = useState('')
  const [date, setDate] = useState('')
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const create = useMutation({
    mutationFn: async () =>
      unwrap(await supabase.rpc('create_wedding', { p_name: name.trim(), p_wedding_date: date || undefined })),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: meQuery.queryKey })
      await navigate({ to: '/' })
    },
  })

  return (
    <main className="centered narrow">
      <h1>Crea vuestra boda</h1>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          create.mutate()
        }}
      >
        <label>
          Nombre
          <input required placeholder="Boda de Ana y Luis" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Fecha (opcional)
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <button type="submit" disabled={create.isPending}>Crear</button>
        {create.isError && <p className="error">{create.error.message}</p>}
      </form>
    </main>
  )
}
