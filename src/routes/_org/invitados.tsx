import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, unwrap } from '../../lib/supabase'
import type { Guest, Household, RsvpStatus } from '../../lib/database.types'
import { MutationError, QueryState, confirmDelete } from '../../components/ui'

type HouseholdWithGuests = Household & { guests: Guest[] }

const householdsQuery = (weddingId: string) =>
  queryOptions({
    queryKey: ['households', weddingId],
    queryFn: async () =>
      unwrap(
        await supabase
          .from('households')
          .select('*, guests!guests_household_id_fkey(*)')
          .eq('wedding_id', weddingId)
          .order('name')
          .order('created_at', { referencedTable: 'guests' }),
      ) as HouseholdWithGuests[],
  })

export const Route = createFileRoute('/_org/invitados')({
  loader: ({ context }) => context.queryClient.ensureQueryData(householdsQuery(context.wedding.id)),
  component: GuestsPage,
})

const RSVP_LABEL: Record<RsvpStatus, string> = {
  pending: 'Sin respuesta',
  attending: 'Asiste',
  declined: 'No asiste',
}

function GuestsPage() {
  const { wedding } = Route.useRouteContext()
  const households = useQuery(householdsQuery(wedding.id))
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['households', wedding.id] })
  const [newHousehold, setNewHousehold] = useState('')

  const addHousehold = useMutation({
    mutationFn: async (name: string) =>
      unwrap(await supabase.from('households').insert({ wedding_id: wedding.id, name })),
    onSuccess: () => {
      setNewHousehold('')
      return refresh()
    },
  })

  const all = households.data?.flatMap((h) => h.guests) ?? []
  const count = (s: RsvpStatus) => all.filter((g) => g.rsvp_status === s).length

  return (
    <section className="stack">
      <h1>Invitados</h1>
      <p className="muted">
        {all.length} invitados · {count('attending')} asisten · {count('declined')} no asisten ·{' '}
        {count('pending')} sin respuesta
      </p>

      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          if (newHousehold.trim()) addHousehold.mutate(newHousehold.trim())
        }}
      >
        <input
          placeholder="Nueva familia o grupo (p. ej. Familia García)"
          value={newHousehold}
          onChange={(e) => setNewHousehold(e.target.value)}
        />
        <button type="submit" disabled={addHousehold.isPending}>Añadir</button>
      </form>
      <MutationError error={addHousehold.error} />

      <QueryState isPending={households.isPending} error={households.error}>
        {households.data?.length === 0 && <p className="muted">Aún no hay invitados.</p>}
        {households.data?.map((h) => (
          <HouseholdCard key={h.id} household={h} onChange={refresh} />
        ))}
      </QueryState>
    </section>
  )
}

function HouseholdCard({ household, onChange }: { household: HouseholdWithGuests; onChange: () => Promise<void> }) {
  const [adding, setAdding] = useState(false)
  const remove = useMutation({
    mutationFn: async () => unwrap(await supabase.from('households').delete().eq('id', household.id)),
    onSuccess: onChange,
  })
  const setLeader = useMutation({
    mutationFn: async (guestId: string | null) =>
      unwrap(await supabase.from('households').update({ leader_guest_id: guestId }).eq('id', household.id)),
    onSuccess: onChange,
  })
  // Only someone who can sign in can lead.
  const candidates = household.guests.filter((g) => g.email && !g.is_child)

  return (
    <article className="card">
      <header className="row spread">
        <h2>{household.name}</h2>
        <div className="row">
          <button className="secondary" onClick={() => setAdding((v) => !v)}>
            {adding ? 'Cancelar' : 'Añadir persona'}
          </button>
          <button
            className="danger"
            onClick={() => confirmDelete(`«${household.name}» y sus ${household.guests.length} invitados`) && remove.mutate()}
          >
            Borrar
          </button>
        </div>
      </header>
      <label className="inline small">
        Responsable del grupo
        <select
          value={household.leader_guest_id ?? ''}
          disabled={setLeader.isPending}
          onChange={(e) => setLeader.mutate(e.target.value || null)}
        >
          <option value="">Nadie (cada uno responde por sí mismo)</option>
          {candidates.map((g) => (
            <option key={g.id} value={g.id}>
              {g.first_name} {g.last_name}
            </option>
          ))}
        </select>
      </label>
      {candidates.length === 0 && (
        <p className="muted small">Para elegir responsable, añade a un adulto con correo.</p>
      )}
      <MutationError error={remove.error ?? setLeader.error} />
      {adding && (
        <GuestForm
          household={household}
          onDone={async () => {
            setAdding(false)
            await onChange()
          }}
        />
      )}
      <ul className="list">
        {household.guests.map((g) => (
          <GuestRow key={g.id} guest={g} isLeader={g.id === household.leader_guest_id} onChange={onChange} />
        ))}
      </ul>
    </article>
  )
}

function GuestForm({ household, onDone }: { household: Household; onDone: () => Promise<void> }) {
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', phone: '', is_child: false })
  const add = useMutation({
    mutationFn: async () =>
      unwrap(
        await supabase.from('guests').insert({
          wedding_id: household.wedding_id,
          household_id: household.id,
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim() || null,
          email: form.email.trim().toLowerCase() || null,
          phone: form.phone.trim() || null,
          is_child: form.is_child,
        }),
      ),
    onSuccess: onDone,
  })
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  return (
    <form
      className="grid"
      onSubmit={(e) => {
        e.preventDefault()
        add.mutate()
      }}
    >
      <input required placeholder="Nombre" value={form.first_name} onChange={set('first_name')} />
      <input placeholder="Apellidos" value={form.last_name} onChange={set('last_name')} />
      <input type="email" placeholder="Correo (para invitarle)" value={form.email} onChange={set('email')} />
      <input type="tel" placeholder="Teléfono" value={form.phone} onChange={set('phone')} />
      <label className="inline">
        <input type="checkbox" checked={form.is_child} onChange={set('is_child')} /> Niño/a
      </label>
      <button type="submit" disabled={add.isPending}>Guardar</button>
      <MutationError error={add.error} />
    </form>
  )
}

function GuestRow({ guest, isLeader, onChange }: { guest: Guest; isLeader: boolean; onChange: () => Promise<void> }) {
  // Organisers can record answers given by phone, for guests without an account.
  const setRsvp = useMutation({
    mutationFn: async (status: RsvpStatus) =>
      unwrap(
        await supabase
          .from('guests')
          .update({ rsvp_status: status, rsvp_responded_at: status === 'pending' ? null : new Date().toISOString() })
          .eq('id', guest.id),
      ),
    onSuccess: onChange,
  })
  const remove = useMutation({
    mutationFn: async () => unwrap(await supabase.from('guests').delete().eq('id', guest.id)),
    onSuccess: onChange,
  })
  const invite = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.functions.invoke('invite-guest', { body: { guest_id: guest.id } })
      if (error) {
        // FunctionsHttpError carries the response; surface our Spanish message.
        const body = await (error.context as Response | undefined)?.json?.().catch(() => null)
        throw new Error(body?.error ?? error.message)
      }
    },
    onSuccess: onChange,
  })

  const name = [guest.first_name, guest.last_name].filter(Boolean).join(' ')
  return (
    <li className="row spread">
      <div>
        <strong>{name}</strong> {isLeader && <span className="tag ok">responsable</span>}{' '}
        {guest.is_child && <span className="tag">niño/a</span>}
        <div className="muted small">
          {guest.email ?? 'sin correo'}
          {guest.dietary_notes && ` · 🍽 ${guest.dietary_notes}`}
          {guest.invited_at && ' · invitación enviada'}
          {guest.terms_accepted_at && ' · condiciones aceptadas'}
        </div>
        <MutationError error={setRsvp.error ?? remove.error ?? invite.error} />
      </div>
      <div className="row">
        <select
          value={guest.rsvp_status}
          disabled={setRsvp.isPending}
          onChange={(e) => setRsvp.mutate(e.target.value as RsvpStatus)}
          aria-label="Respuesta"
        >
          {Object.entries(RSVP_LABEL).map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
        {guest.email && (
          <button className="secondary" disabled={invite.isPending} onClick={() => invite.mutate()}>
            {invite.isPending ? 'Enviando…' : guest.invited_at ? 'Reenviar invitación' : 'Invitar'}
          </button>
        )}
        <button className="danger" onClick={() => confirmDelete(name) && remove.mutate()}>
          Borrar
        </button>
      </div>
    </li>
  )
}
