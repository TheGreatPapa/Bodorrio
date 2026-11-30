# Bodorrio

Gestor de boda: invitados con confirmación de asistencia (RSVP), presupuesto,
tareas y eventos/lugares. La interfaz está en español.

- **Frontend:** Vite + React 19 + TanStack Router (rutas por archivos) + TanStack Query. SPA desplegada en Vercel.
- **Backend:** Supabase (Postgres con RLS, Auth, Edge Functions). No hay servidor propio.

## Modelo de acceso

| Quién | Cómo entra | Qué ve |
| --- | --- | --- |
| Organizadores (los novios) | Cuenta creada a mano en Supabase; luego crean la boda en `/nueva-boda` | Todo lo de su boda |
| Invitados | Invitación por correo desde la pantalla de Invitados (Edge Function `invite-guest`) | Nombre y fecha de la boda, eventos marcados como visibles, y su propia familia/grupo para confirmar asistencia |
| Cualquier otro | — | Nada |

Las reglas viven en la base de datos (RLS), no en el frontend:
`supabase/migrations/`. Los invitados no pueden modificar filas directamente;
la confirmación pasa por la función `submit_rsvp`, que solo toca los campos de
RSVP y solo de su propia familia/grupo.

Todas las tablas llevan `wedding_id` para poder pasar a varias bodas más
adelante sin migrar datos.

## Puesta en marcha

### 1. Supabase

1. Enlaza el proyecto y aplica las migraciones:
   ```bash
   npx supabase login
   npx supabase link --project-ref TU_PROJECT_REF
   npx supabase db push
   ```
2. **SMTP propio (obligatorio para invitar).** El correo integrado de Supabase
   solo envía a miembros de tu equipo de Supabase y como mucho 2 correos por
   hora. Configura un proveedor (Resend, Brevo, SES…) en
   *Authentication → Emails → SMTP Settings*. Aun así el límite por defecto es
   30 correos/hora: invita por tandas o súbelo en *Authentication → Rate Limits*.
3. *Authentication → Sign In / Providers*: desactiva **Allow new users to sign up**.
   Las cuentas solo existen por invitación.
4. *Authentication → URL Configuration*: pon la URL de Vercel como Site URL y
   añade `https://TU-DOMINIO/bienvenida` y `https://TU-DOMINIO/acceso` a Redirect URLs.
5. Crea vuestra cuenta de organizadores en *Authentication → Users → Add user*.
6. Despliega la Edge Function y su secreto:
   ```bash
   npx supabase secrets set SITE_URL=https://TU-DOMINIO
   npx supabase functions deploy invite-guest
   ```

### 2. Frontend en local

```bash
cp .env.example .env.local   # rellena URL y publishable key
npm install
npm run dev
```

### 3. Vercel

Importa el repositorio, framework *Vite*, y añade `VITE_SUPABASE_URL` y
`VITE_SUPABASE_PUBLISHABLE_KEY` como variables de entorno. `vercel.json`
redirige todas las rutas a `index.html` (necesario en una SPA).

## Desarrollo

- `npm run typecheck` — comprobación de tipos.
- `npm run db:types` — regenera `src/lib/database.types.ts` desde el proyecto
  enlazado. Ahora mismo ese archivo está escrito a mano: regenéralo en cuanto
  enlaces el proyecto y cada vez que cambies el esquema.
- `db-tests/run.sh` — aplica las migraciones en un Postgres local (sobre una
  imitación mínima del esquema `auth` de Supabase) y comprueba las reglas de
  acceso como organizador, invitado, desconocido y anónimo. Los `ERROR` de la
  salida son los esperados: cada uno va precedido de una línea `expect`.
- `src/routeTree.gen.ts` lo genera el plugin de TanStack Router; se versiona
  para que `tsc` funcione antes de arrancar Vite.

## Pendiente / decisiones abiertas

- Tiempo real (Supabase Realtime) entre los dos organizadores: sin activar;
  se decidirá por flujo concreto.
- Imágenes (Storage): todavía no se usan.
- Un correo por persona invitada: los niños o mayores sin correo los confirma
  quien tenga cuenta en su familia/grupo, o los organizadores a mano.
