import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, unwrap } from '../../lib/supabase'
import type { WeddingEvent } from '../../lib/database.types'
import { formatDateTime, fromDateTimeLocal, toDateTimeLocal } from '../../lib/format'
import { MutationError, QueryState, confirmDelete } from '../../components/ui'

const eventsQuery = (weddingId: string) =>
  queryOptions({
    queryKey: ['events', weddingId],
    queryFn: async () =>
      unwrap(
        await supabase.from('events').select('*').eq('wedding_id', weddingId).order('starts_at', { nullsFirst: false }),
      ),
  })

export const Route = createFileRoute('/_org/eventos')({
  loader: ({ context }) => context.queryClient.ensureQueryData(eventsQuery(context.wedding.id)),
  component: EventsPage,
})

function EventsPage() {
  const { wedding } = Route.useRouteContext()
  const events = useQuery(eventsQuery(wedding.id))
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['events', wedding.id] })
  const [editing, setEditing] = useState<WeddingEvent | 'new' | null>(null)

  return (
    <section className="stack">
      <header className="row spread">
        <h1>Eventos y lugares</h1>
        {editing === null && <button onClick={() => setEditing('new')}>Nuevo evento</button>}
      </header>
      <p className="muted">
        Ceremonia, banquete, preboda… Solo los marcados como visibles los verán los invitados.
      </p>
      {editing !== null && (
        <EventForm
          weddingId={wedding.id}
          event={editing === 'new' ? null : editing}
          onDone={async () => {
            setEditing(null)
            await refresh()
          }}
          onCancel={() => setEditing(null)}
        />
      )}
      <QueryState isPending={events.isPending} error={events.error}>
        {events.data?.length === 0 && <p className="muted">Aún no hay eventos.</p>}
        {events.data?.map((ev) => (
          <EventCard key={ev.id} event={ev} onEdit={() => setEditing(ev)} onChange={refresh} />
        ))}
      </QueryState>
    </section>
  )
}

function EventCard({ event, onEdit, onChange }: { event: WeddingEvent; onEdit: () => void; onChange: () => Promise<void> }) {
  const remove = useMutation({
    mutationFn: async () => unwrap(await supabase.from('events').delete().eq('id', event.id)),
    onSuccess: onChange,
  })
  return (
    <article className="card">
      <header className="row spread">
        <div>
          <h2>{event.title}</h2>
          <span className={`tag ${event.visible_to_guests ? 'ok' : ''}`}>
            {event.visible_to_guests ? 'Visible para invitados' : 'Privado'}
          </span>
        </div>
        <div className="row">
          <button className="secondary" onClick={onEdit}>Editar</button>
          <button className="danger" onClick={() => confirmDelete(`«${event.title}»`) && remove.mutate()}>Borrar</button>
        </div>
      </header>
      <p>{formatDateTime(event.starts_at)}</p>
      {(event.venue_name || event.address) && (
        <p>
          {event.venue_name} {event.address && <span className="muted">· {event.address}</span>}
        </p>
      )}
      {event.description && <p className="muted">{event.description}</p>}
      <MutationError error={remove.error} />
    </article>
  )
}

function EventForm({
  weddingId,
  event,
  onDone,
  onCancel,
}: {
  weddingId: string
  event: WeddingEvent | null
  onDone: () => Promise<void>
  onCancel: () => void
}) {
  const [form, setForm] = useState({
    title: event?.title ?? '',
    starts_at: toDateTimeLocal(event?.starts_at ?? null),
    ends_at: toDateTimeLocal(event?.ends_at ?? null),
    venue_name: event?.venue_name ?? '',
    address: event?.address ?? '',
    map_url: event?.map_url ?? '',
    description: event?.description ?? '',
    visible_to_guests: event?.visible_to_guests ?? false,
  })
  const save = useMutation({
    mutationFn: async () => {
      if (form.map_url && !/^https?:\/\//i.test(form.map_url)) throw new Error('El enlace del mapa debe empezar por https://')
      const values = {
        title: form.title.trim(),
        starts_at: fromDateTimeLocal(form.starts_at),
        ends_at: fromDateTimeLocal(form.ends_at),
        venue_name: form.venue_name.trim() || null,
        address: form.address.trim() || null,
        map_url: form.map_url.trim() || null,
        description: form.description.trim() || null,
        visible_to_guests: form.visible_to_guests,
      }
      if (event) unwrap(await supabase.from('events').update(values).eq('id', event.id))
      else unwrap(await supabase.from('events').insert({ ...values, wedding_id: weddingId }))
    },
    onSuccess: onDone,
  })
  const set =
    (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm({ ...form, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value })

  return (
    <form
      className="card stack"
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate()
      }}
    >
      <label>Título<input required value={form.title} onChange={set('title')} /></label>
      <div className="row">
        <label>Empieza<input type="datetime-local" value={form.starts_at} onChange={set('starts_at')} /></label>
        <label>Termina<input type="datetime-local" value={form.ends_at} onChange={set('ends_at')} /></label>
      </div>
      <label>Lugar<input value={form.venue_name} onChange={set('venue_name')} /></label>
      <label>Dirección<input value={form.address} onChange={set('address')} /></label>
      <label>Enlace al mapa<input type="url" value={form.map_url} onChange={set('map_url')} /></label>
      <label>Información para invitados<textarea rows={3} value={form.description} onChange={set('description')} /></label>
      <label className="inline">
        <input type="checkbox" checked={form.visible_to_guests} onChange={set('visible_to_guests')} /> Visible para los invitados
      </label>
      <div className="row">
        <button type="submit" disabled={save.isPending}>Guardar</button>
        <button type="button" className="secondary" onClick={onCancel}>Cancelar</button>
      </div>
      <MutationError error={save.error} />
    </form>
  )
}
