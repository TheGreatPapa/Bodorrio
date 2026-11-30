import { Outlet, createRootRouteWithContext } from '@tanstack/react-router'
import type { QueryClient } from '@tanstack/react-query'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: () => <Outlet />,
  notFoundComponent: () => (
    <main className="centered">
      <h1>Página no encontrada</h1>
      <a href="/">Volver al inicio</a>
    </main>
  ),
  errorComponent: ({ error }) => (
    <main className="centered">
      <h1>Algo ha fallado</h1>
      <p className="error">{error instanceof Error ? error.message : String(error)}</p>
      <a href="/">Volver al inicio</a>
    </main>
  ),
})
