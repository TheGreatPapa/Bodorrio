# Bodorrio

Gestor de boda: invitados con confirmación de asistencia (RSVP), presupuesto,
tareas y eventos/lugares. La interfaz está en español.

- **Frontend:** Vite + React 19 + TanStack Router (rutas por archivos) + TanStack Query. SPA desplegada en Vercel.
- **Backend:** Supabase (Postgres con RLS, Auth, Edge Functions). No hay servidor propio.

## Modelo de acceso

| Quién | Cómo entra | Qué ve |
| --- | --- | --- |
| Organizadores (los novios) | Cuenta creada a mano en Supabase; luego crean la boda en `/nueva-boda` | Todo lo de su boda |
| Invitados | Invitación por correo desde la pantalla de Invitados (Edge Function `invite-guest`) | Tras aceptar las condiciones: nombre y fecha de la boda, eventos marcados como visibles y su propia respuesta |
| Responsable de grupo | Un invitado elegido por los organizadores | Lo mismo, más todas las personas de su grupo, y puede responder por ellas |
| Cualquier otro | — | Nada |

Las reglas viven en la base de datos (RLS), no en el frontend:
`supabase/migrations/`. Los invitados no pueden modificar filas directamente;
la confirmación pasa por la función `submit_rsvp`, que solo toca los campos de
RSVP, y solo de uno mismo o del grupo que se lidera.

**Condiciones.** Hasta aceptar las condiciones (`src/lib/terms.ts`), un
invitado solo ve el nombre y la fecha de la boda. Las condiciones explican que
la persona responsable del grupo ve las respuestas y alergias del grupo. El
texto es un **borrador**: rellena `ORGANISER_CONTACT` y haz que lo revise
alguien con criterio legal antes de invitar a nadie. Si cambias el texto, sube
`TERMS_VERSION` y todos tendrán que aceptarlo de nuevo (la app lo exige; la
base de datos solo exige haber aceptado alguna versión).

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
2. **Correo con Resend (obligatorio para invitar).** El correo integrado de
   Supabase solo envía a miembros de tu equipo de Supabase y como mucho 2
   correos por hora.
   1. En Resend, verifica un dominio propio (registros DNS). Sin dominio
      verificado Resend solo envía a tu propia dirección.
   2. Crea una API key con permiso solo de envío.
   3. En Supabase, *Authentication → Emails → SMTP Settings*: host
      `smtp.resend.com`, puerto `465`, usuario `resend`, contraseña = la API key,
      remitente `no-responder@TU-DOMINIO`.
   4. El límite por defecto de Supabase con SMTP propio es 30 correos/hora, y
      el plan gratuito de Resend tiene cupo diario: invita por tandas o sube el
      límite en *Authentication → Rate Limits*.
   5. Traduce las plantillas *Invite user* y *Magic link* al español en
      *Authentication → Emails → Templates*.
3. *Authentication → Sign In / Providers*: desactiva **Allow new users to sign up**.
   Las cuentas solo existen por invitación.
4. *Authentication → URL Configuration*: pon la URL de Vercel como Site URL y
   añade `https://TU-DOMINIO/bienvenida` y `https://TU-DOMINIO/acceso` a Redirect URLs.
5. Crea las cuentas de los organizadores en *Authentication → Users → Add user*.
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
  (necesita `npx supabase login`). Hazlo cada vez que cambies el esquema. Los
  tipos que usa la app están en `src/lib/models.ts`.
- `db-tests/rls_assert.sql` — las mismas comprobaciones en SQL autoverificable;
  se puede ejecutar en el editor SQL de Supabase (todo va en una transacción
  que se deshace, no deja datos). Si todo va bien devuelve
  `ALL ACCESS TESTS PASSED`; si no, el error dice qué regla falla.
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
  la persona responsable del grupo, o los organizadores a mano.
