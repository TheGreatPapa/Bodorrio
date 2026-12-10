import { useState } from 'react'
import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, unwrap } from '../../lib/supabase'
import { budgetSummaryQuery, guestStatusQuery, tasksQuery } from '../../lib/queries'
import { meQuery } from '../../lib/me'
import { daysUntil, formatDate, formatMoney } from '../../lib/format'
import { MutationError } from '../../components/ui'

export const Route = createFileRoute('/_org/panel')({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(budgetSummaryQuery(context.wedding.id)),
      context.queryClient.ensureQueryData(tasksQuery(context.wedding.id)),
      context.queryClient.ensureQueryData(guestStatusQuery(context.wedding.id)),
    ]),
  component: DashboardPage,
})

function DashboardPage() {
  const { wedding } = Route.useRouteContext()
  const budget = useQuery(budgetSummaryQuery(wedding.id))
  const tasks = useQuery(tasksQuery(wedding.id))
  const guests = useQuery(guestStatusQuery(wedding.id))
  const [editing, setEditing] = useState(false)

  const days = daysUntil(wedding.wedding_date)
  const money = (c: number) => formatMoney(c, wedding.currency)
  const planned = budget.data?.reduce((s, c) => s + c.planned_cents, 0) ?? 0
  const committed = budget.data?.reduce((s, c) => s + c.committed_cents, 0) ?? 0
  const paid = budget.data?.reduce((s, c) => s + c.paid_cents, 0) ?? 0
  const openTasks = tasks.data?.filter((t) => t.status !== 'done') ?? []
  const overdue = openTasks.filter((t) => (daysUntil(t.due_date) ?? 0) < 0).length
  const g = guests.data ?? []
  const attending = g.filter((x) => x.rsvp_status === 'attending').length
  const pending = g.filter((x) => x.rsvp_status === 'pending').length

  return (
    <section className="stack">
      <header className="row spread">
        <div>
          <h1>{wedding.name}</h1>
          <p className="muted">
            {wedding.wedding_date
              ? `${formatDate(wedding.wedding_date)}${days !== null && days >= 0 ? ` · faltan ${days} días` : ''}`
              : 'Sin fecha todavía'}
          </p>
        </div>
        {!editing && <button className="secondary" onClick={() => setEditing(true)}>Editar boda</button>}
      </header>
      {editing && <WeddingForm onDone={() => setEditing(false)} />}

      <div className="stats">
        <Link to="/invitados" className="stat">
          <span className="muted small">Invitados</span>
          <strong>{g.length}</strong>
          <span className="small">{attending} asisten · {pending} sin responder</span>
        </Link>
        <Link to="/presupuesto" className="stat">
          <span className="muted small">Presupuesto</span>
          <strong>{money(committed)}</strong>
          <span className={`small ${committed > planned ? 'error' : ''}`}>
            de {money(planned)} previstos · {money(paid)} pagado
          </span>
        </Link>
        <Link to="/tareas" className="stat">
          <span className="muted small">Tareas</span>
          <strong>{openTasks.length} pendientes</strong>
          <span className={`small ${overdue ? 'error' : ''}`}>{overdue} vencidas</span>
        </Link>
      </div>

      <h2>Próximas tareas</h2>
      {openTasks.length === 0 ? (
        <p className="muted">Nada pendiente.</p>
      ) : (
        <ul className="list">
          {openTasks.slice(0, 5).map((t) => (
            <li key={t.id} className="row spread">
              <span>{t.title}</span>
              <span className="muted small">{t.due_date ? formatDate(t.due_date) : 'Sin fecha'}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function WeddingForm({ onDone }: { onDone: () => void }) {
  const { wedding } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const router = useRouter()
  const [name, setName] = useState(wedding.name)
  const [date, setDate] = useState(wedding.wedding_date ?? '')
  const save = useMutation({
    mutationFn: async () =>
      unwrap(await supabase.from('weddings').update({ name: name.trim(), wedding_date: date || null }).eq('id', wedding.id)),
    onSuccess: async () => {
      // The wedding lives in "me" and in the route context: refresh both.
      await queryClient.invalidateQueries({ queryKey: meQuery.queryKey })
      await router.invalidate()
      onDone()
    },
  })
  return (
    <form
      className="card row"
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate()
      }}
    >
      <input required value={name} onChange={(e) => setName(e.target.value)} aria-label="Nombre" />
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Fecha" />
      <button type="submit" disabled={save.isPending}>Guardar</button>
      <button type="button" className="secondary" onClick={onDone}>Cancelar</button>
      <MutationError error={save.error} />
    </form>
  )
}
