import { queryOptions } from '@tanstack/react-query'
import type { Session } from '@supabase/supabase-js'
import { supabase, unwrap } from './supabase'
import type { Guest, Wedding } from './database.types'

/**
 * Who is using the app:
 *  - anonymous: no session
 *  - member: organiser of a wedding (the couple)
 *  - guest: invited guest
 *  - none: signed in but linked to no wedding (can create one)
 */
export type Me =
  | { kind: 'anonymous' }
  | { kind: 'none'; session: Session }
  | { kind: 'member'; session: Session; wedding: Wedding }
  | { kind: 'guest'; session: Session; wedding: Wedding; guest: Guest }

export const meQuery = queryOptions({
  queryKey: ['me'],
  staleTime: Infinity,
  queryFn: async (): Promise<Me> => {
    const { data } = await supabase.auth.getSession()
    const session = data.session
    if (!session) return { kind: 'anonymous' }
    const userId = session.user.id

    // Single-wedding app for now: take the first membership.
    const membership = unwrap(
      await supabase
        .from('wedding_members')
        .select('wedding_id')
        .eq('user_id', userId)
        .limit(1)
        .maybeSingle(),
    )
    if (membership) {
      const wedding = unwrap(
        await supabase.from('weddings').select('*').eq('id', membership.wedding_id).single(),
      )
      return { kind: 'member', session, wedding }
    }

    const guest = unwrap(
      await supabase.from('guests').select('*').eq('user_id', userId).limit(1).maybeSingle(),
    )
    if (guest) {
      const wedding = unwrap(
        await supabase.from('weddings').select('*').eq('id', guest.wedding_id).single(),
      )
      return { kind: 'guest', session, wedding, guest }
    }

    return { kind: 'none', session }
  },
})
