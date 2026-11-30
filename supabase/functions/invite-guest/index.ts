// Invites a guest to the platform by email and links the new auth user to
// the guest row. Only members of the guest's wedding may call it.
//
// Required secret: SITE_URL (e.g. https://bodorrio.vercel.app). The invite
// link sends the guest to SITE_URL/bienvenida. That URL must also be in
// Auth > URL Configuration > Redirect URLs.
import { withSupabase } from 'npm:@supabase/server@1'

const json = (status: number, body: unknown) => Response.json(body, { status })

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return json(405, { error: 'Método no permitido' })

    const siteUrl = Deno.env.get('SITE_URL')
    if (!siteUrl) return json(500, { error: 'Falta configurar SITE_URL' })

    let guestId: unknown
    try {
      guestId = (await req.json())?.guest_id
    } catch {
      return json(400, { error: 'Cuerpo JSON inválido' })
    }
    if (typeof guestId !== 'string') return json(400, { error: 'Falta guest_id' })

    // Read through the caller's RLS. Guests can read rows of their own
    // household too, so membership is checked explicitly below.
    const { data: guest, error: guestError } = await ctx.supabase
      .from('guests')
      .select('id, wedding_id, email, user_id')
      .eq('id', guestId)
      .maybeSingle()
    if (guestError) return json(500, { error: guestError.message })
    if (!guest) return json(404, { error: 'Invitado no encontrado' })

    const { data: isMember, error: memberError } = await ctx.supabase.rpc('is_wedding_member', {
      p_wedding_id: guest.wedding_id,
    })
    if (memberError) return json(500, { error: memberError.message })
    if (!isMember) return json(403, { error: 'Solo los organizadores pueden invitar' })

    if (!guest.email) return json(400, { error: 'El invitado no tiene correo electrónico' })

    const { data: invited, error: inviteError } = await ctx.supabaseAdmin.auth.admin.inviteUserByEmail(
      guest.email,
      {
        redirectTo: new URL('/bienvenida', siteUrl).toString(),
        data: { wedding_id: guest.wedding_id, guest_id: guest.id },
      },
    )
    if (inviteError) {
      if (inviteError.code === 'email_exists') {
        return json(409, { error: 'Ese correo ya tiene una cuenta en la plataforma' })
      }
      if (inviteError.code === 'over_email_send_rate_limit') {
        return json(429, { error: 'Límite de envío de correos alcanzado. Inténtalo más tarde.' })
      }
      return json(502, { error: inviteError.message })
    }

    const { error: linkError } = await ctx.supabaseAdmin
      .from('guests')
      .update({ user_id: invited.user.id, invited_at: new Date().toISOString() })
      .eq('id', guest.id)
    if (linkError) return json(500, { error: linkError.message })

    return json(200, { ok: true })
  }),
}
