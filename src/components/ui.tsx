import type { ReactNode } from 'react'

export function QueryState({
  isPending,
  error,
  children,
}: {
  isPending: boolean
  error: Error | null
  children: ReactNode
}) {
  if (error) return <p className="error">Error: {error.message}</p>
  if (isPending) return <p className="muted">Cargando…</p>
  return <>{children}</>
}

export function MutationError({ error }: { error: Error | null }) {
  return error ? <p className="error">{error.message}</p> : null
}

/** Asks before destructive actions. */
export function confirmDelete(what: string): boolean {
  return window.confirm(`¿Seguro que quieres borrar ${what}? No se puede deshacer.`)
}
