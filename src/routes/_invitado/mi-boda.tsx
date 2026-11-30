import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, unwrap } from '../../lib/supabase'
import type { Guest, RsvpStatus } from '../../lib/database.types'
import { daysUntil, formatDate, formatDateTime } from '../../lib/format'
import { MutationError, QueryState } from '../../components/ui'

// RLS already limits guests to visible events and their own household, so
// these queries need no extra filters to be safe; filters are for clarity.
const guestEventsQuery = (weddingId: string) =>
  queryOptions({
    queryKey: ['guest', weddingId, 'events'],
    queryFn: async () =>
      unwrap(
        await supabase
          .from('events')
          .select('*')
          .eq('wedding_id', weddingId)
          .eq('visible_to_guests', true)
          .order('starts_at', { nullsFirst: false }),
      ),
  })

// RLS returns the whole party to its leader and only their own row to
// everyone else, so the same query serves both.
const householdQuery = (householdId: string) =>
  queryOptions({
    queryKey: ['guest', householdId, 'household'],
    queryFn: async () => {
      const [party, members] = await Promise.all([
        supabase.from('households').select('name, leader_guest_id').eq('id', householdId).single(),
        supabase.from('guests').select('*').eq('household_id', householdId).order('created_at'),
      ])
      return { party: unwrap(party), members: unwrap(members) }
    },
  })

export const Route = createFileRoute('/_invitado/mi-boda')({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(guestEventsQuery(context.wedding.id)),
      context.queryClient.ensureQueryData(householdQuery(context.guest.household_id)),
    ]),
  component: GuestHomePage,
})

function GuestHomePage() {
  const { wedding, guest } = Route.useRouteContext()
  const events = useQuery(guestEventsQuery(wedding.id))
  const household = useQuery(householdQuery(guest.household_id))
  const days = daysUntil(wedding.wedding_date)
  const isLeader = household.data?.party.leader_guest_id === guest.id

  return (
    <section className="stack">
      <header>
        <p className="muted">Hola, {guest.first_name}</p>
        <h1>{wedding.name}</h1>
        <p>
          {wedding.wedding_date ? formatDate(wedding.wedding_date) : 'Fecha por confirmar'}
          {days !== null && days > 0 && <span className="muted"> · faltan {days} días</span>}
        </p>
      </header>

      <h2>{isLeader ? `¿Venís? · ${household.data?.party.name}` : '¿Vienes?'}</h2>
      {isLeader && (
        <p className="muted small">
          Eres la persona responsable de este grupo: puedes responder por todos. Hazlo solo con su conocimiento.
        </p>
      )}
      <QueryState isPending={household.isPending} error={household.error}>
        {household.data?.members.map((g) => <RsvpCard key={g.id} guest={g} />)}
      </QueryState>

      <h2>Cuándo y dónde</h2>
      <QueryState isPending={events.isPending} error={events.error}>
        {events.data?.length === 0 && <p className="muted">Pronto compartiremos los detalles.</p>}
        {events.data?.map((ev) => (
          <article key={ev.id} className="card">
            <h3>{ev.title}</h3>
            <p>{formatDateTime(ev.starts_at)}</p>
            {ev.venue_name && (
              <p>
                <strong>{ev.venue_name}</strong>
              </p>
            )}
            {ev.address && <p className="muted">{ev.address}</p>}
            {ev.map_url && (
              <a href={ev.map_url} target="_blank" rel="noopener noreferrer">
                Ver en el mapa
              </a>
            )}
            {ev.description && <p>{ev.description}</p>}
          </article>
        ))}
      </QueryState>
    </section>
  )
}

function RsvpCard({ guest }: { guest: Guest }) {
  const queryClient = useQueryClient()
  const [dietary, setDietary] = useState(guest.dietary_notes ?? '')
  const submit = useMutation({
    mutationFn: async (status: Exclude<RsvpStatus, 'pending'>) =>
      unwrap(
        await supabase.rpc('submit_rsvp', {
          p_guest_id: guest.id,
          p_status: status,
          p_dietary_notes: dietary.trim() || null,
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['guest', guest.household_id, 'household'] }),
  })

  return (
    <article className="card stack">
      <header className="row spread">
        <strong>
          {guest.first_name} {guest.last_name}
        </strong>
        <span className={`tag ${guest.rsvp_status === 'attending' ? 'ok' : ''}`}>
          {guest.rsvp_status === 'attending'
            ? 'Asiste'
            : guest.rsvp_status === 'declined'
              ? 'No asiste'
              : 'Sin responder'}
        </span>
      </header>
      <label>
        Alergias o dieta especial
        <input value={dietary} onChange={(e) => setDietary(e.target.value)} placeholder="Vegetariano, celiaquía…" />
      </label>
      <div className="row">
        <button disabled={submit.isPending} onClick={() => submit.mutate('attending')}>
          Sí, asistiré
        </button>
        <button className="secondary" disabled={submit.isPending} onClick={() => submit.mutate('declined')}>
          No podré ir
        </button>
      </div>
      <MutationError error={submit.error} />
    </article>
  )
}
