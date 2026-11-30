import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, unwrap } from '../../lib/supabase'
import { tasksQuery } from '../../lib/queries'
import type { Task, TaskStatus } from '../../lib/database.types'
import { daysUntil, formatDate } from '../../lib/format'
import { MutationError, QueryState, confirmDelete } from '../../components/ui'

export const Route = createFileRoute('/_org/tareas')({
  loader: ({ context }) => context.queryClient.ensureQueryData(tasksQuery(context.wedding.id)),
  component: TasksPage,
})

const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: 'Pendiente',
  in_progress: 'En curso',
  done: 'Hecha',
}

function TasksPage() {
  const { wedding } = Route.useRouteContext()
  const tasks = useQuery(tasksQuery(wedding.id))
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['tasks', wedding.id] })
  const [showDone, setShowDone] = useState(false)
  const [title, setTitle] = useState('')
  const [due, setDue] = useState('')

  const add = useMutation({
    mutationFn: async () =>
      unwrap(await supabase.from('tasks').insert({ wedding_id: wedding.id, title: title.trim(), due_date: due || null })),
    onSuccess: async () => {
      setTitle('')
      setDue('')
      await refresh()
    },
  })

  const visible = (tasks.data ?? []).filter((t) => showDone || t.status !== 'done')
  const doneCount = (tasks.data ?? []).filter((t) => t.status === 'done').length

  return (
    <section className="stack">
      <h1>Tareas</h1>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          add.mutate()
        }}
      >
        <input required placeholder="Nueva tarea (p. ej. Reservar fotógrafo)" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Fecha límite" />
        <button type="submit" disabled={add.isPending}>Añadir</button>
      </form>
      <MutationError error={add.error} />
      <label className="inline">
        <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Mostrar hechas ({doneCount})
      </label>
      <QueryState isPending={tasks.isPending} error={tasks.error}>
        {visible.length === 0 && <p className="muted">No hay tareas pendientes.</p>}
        <ul className="list">
          {visible.map((t) => (
            <TaskRow key={t.id} task={t} onChange={refresh} />
          ))}
        </ul>
      </QueryState>
    </section>
  )
}

function TaskRow({ task, onChange }: { task: Task; onChange: () => Promise<void> }) {
  const setStatus = useMutation({
    mutationFn: async (status: TaskStatus) => unwrap(await supabase.from('tasks').update({ status }).eq('id', task.id)),
    onSuccess: onChange,
  })
  const remove = useMutation({
    mutationFn: async () => unwrap(await supabase.from('tasks').delete().eq('id', task.id)),
    onSuccess: onChange,
  })
  const days = daysUntil(task.due_date)
  const overdue = task.status !== 'done' && days !== null && days < 0

  return (
    <li className="row spread">
      <div>
        <span className={task.status === 'done' ? 'strike' : ''}>{task.title}</span>
        <div className={`small ${overdue ? 'error' : 'muted'}`}>
          {task.due_date ? `${overdue ? 'Vencida: ' : 'Para el '}${formatDate(task.due_date)}` : 'Sin fecha'}
        </div>
        <MutationError error={setStatus.error ?? remove.error} />
      </div>
      <div className="row">
        <select
          value={task.status}
          onChange={(e) => setStatus.mutate(e.target.value as TaskStatus)}
          aria-label="Estado"
        >
          {Object.entries(STATUS_LABEL).map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
        <button className="danger" onClick={() => confirmDelete(`«${task.title}»`) && remove.mutate()}>
          Borrar
        </button>
      </div>
    </li>
  )
}
