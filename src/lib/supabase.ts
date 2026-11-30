import { createClient, type PostgrestSingleResponse } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
if (!url || !key) {
  throw new Error('Faltan VITE_SUPABASE_URL o VITE_SUPABASE_PUBLISHABLE_KEY (ver .env.example)')
}

export const supabase = createClient<Database>(url, key, {
  auth: {
    // Invitation links are sent by the server (inviteUserByEmail), which
    // returns the session in the URL fragment: that needs the implicit flow.
    flowType: 'implicit',
    detectSessionInUrl: true,
    persistSession: true,
  },
})

/** Throws the Supabase error so TanStack Query treats it as a failed query. */
export function unwrap<T>(result: PostgrestSingleResponse<T>): T {
  if (result.error) throw new Error(result.error.message)
  return result.data
}
